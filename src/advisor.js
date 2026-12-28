// XezChess content script (chess.com): read the position, run the bundled
// Stockfish WASM in a Blob Worker (the only worker pattern an MV3 content
// script can use), draw the best moves as arrows and an eval bar.
(() => {
  'use strict';

  const POLL_MS = 250;
  const POLL_JITTER = 0.15; // ±15% random variance to avoid fixed-interval fingerprinting
  const SETTLE_MS = 300;
  // Analysis mode: Stockfish 19 NNUE depth + movetime budget per position.
  const MODES = {
    fast: { depth: 14, movetime: 350 },
    balanced: { depth: 22, movetime: 1000 },
    deep: { depth: 26, movetime: 2500 }
  };
  const HASH_MB = (typeof navigator !== 'undefined' && navigator.deviceMemory >= 4) ? 96 : 64;
  const PONDER_MS = 1400;
  const WATCHDOG_SLACK_MS = 8000; // on top of movetime
  const ENGINE_JITTER_MS = 200; // ±200ms variance on movetime to avoid fixed-timing fingerprints
  const SVG = 'http://www.w3.org/2000/svg';

  const SECONDARY_COLORS = [
    { fill: '#3fb5ff', rim: '#0b3a5c' },
    { fill: '#ffc857', rim: '#5c4308' },
    { fill: '#b79cff', rim: '#2f1d63' }
  ];
  const activeColors = () => {
    const main = /^#[0-9a-f]{6}$/i.test(settings.arrowColor || '') ? settings.arrowColor : '#ff6b3d';
    return [{ fill: main, rim: 'rgba(0, 0, 0, 0.55)' }, ...SECONDARY_COLORS];
  };
  const BRILLIANT_COLOR = { fill: '#22d3ee', rim: '#083344' };
  const THREAT_COLOR = { fill: '#ff4d6d', rim: '#590d22' };
  const PIECES = {
    wp: 'P', wn: 'N', wb: 'B', wr: 'R', wq: 'Q', wk: 'K',
    bp: 'p', bn: 'n', bb: 'b', br: 'r', bq: 'q', bk: 'k'
  };
  const ECO = globalThis.XEZ_ECO || {};
  const BOOK = globalThis.XEZ_BOOK || {};
  const DEFAULTS = globalThis.XEZ_DEFAULTS;
  const DELAYS = { fast: [300, 900], natural: [800, 2600] };

  // Random class/event/attribute prefix per session — shared to MAIN world via document root.
  const PREFIX = 'x' + Math.random().toString(36).slice(2, 8);
  const evtPrefix = PREFIX.replace(/[^a-z0-9]/gi, '');
  document.documentElement?.setAttribute('data-board-key', PREFIX);
  const DATA_FEN = `${evtPrefix}F`;
  const DATA_COLOR = `${evtPrefix}C`;

  const settings = { ...DEFAULTS };
  const isEn = () => settings.lang === 'en';
  let lastFen = null;
  let lastHref = location.href;
  let pendingFen = null;
  let pendingSince = 0;
  let lastMovedFen = null;
  let moveRetries = 0;
  let autoTimer = null;
  let alertTimer = null;
  let lines = []; // [{ type: 'cp' | 'mate', value, uci, reply, wdl? }], best first
  let lastPlayerBest = null; // { fen, pct, uci } before user moved
  let gameScores = [];
  let currentOpening = '';
  let initialClockSec = null;
  let blunderText = '';
  let status = '';
  let overlay = null;

  let worker = null;
  let ready = false;
  let busy = false;
  let pondering = false;
  let busyFen = null;
  let activeMultiPv = 4;
  let activeElo = 'max';
  let found = new Map(); // multipv index -> line
  let watchdog = null;

  const findBoard = () => document.querySelector('wc-chess-board') || document.querySelector('#board');
  const sideToMove = (fen) => ((fen || '').split(' ')[1] === 'b' ? 'b' : 'w');

  // --- position --------------------------------------------------------

  // Preferred: MAIN-world FEN published onto board.dataset (keeps castling & en passant).
  function fenFromGame() {
    const fen = findBoard()?.dataset?.[DATA_FEN];
    return fen && fen.split(' ')[0].split('/').length === 8 ? fen : null;
  }

  // Fallback: rebuild from piece nodes (`square-<file><rank>`, e1 = square-51).
  // shortcut: castling and en passant are lost here, upgrade if chess.com drops board.game.
  function fenFromDom() {
    const board = findBoard();
    if (!board) return null;
    const grid = Array.from({ length: 8 }, () => Array(8).fill(null));
    board.querySelectorAll('.piece').forEach((el) => {
      const sq = [...el.classList].find((c) => /^square-\d\d$/.test(c));
      const pc = [...el.classList].find((c) => PIECES[c]);
      if (sq && pc) grid[8 - Number(sq[8])][Number(sq[7]) - 1] = PIECES[pc];
    });
    if (!grid.flat().some(Boolean)) return null;
    return `${grid.map(rankToFen).join('/')} ${turnFromDom()} - - 0 1`;
  }

  function rankToFen(row) {
    let out = '';
    let gap = 0;
    for (const p of row) {
      if (!p) { gap += 1; continue; }
      out += (gap || '') + p;
      gap = 0;
    }
    return out + (gap || '');
  }

  function turnFromDom() {
    const el = document.querySelector('.clock-player-turn');
    if (el?.classList.contains('clock-white')) return 'w';
    if (el?.classList.contains('clock-black')) return 'b';
    let plies = 0;
    document.querySelectorAll('.move-list .node').forEach((n) => {
      plies += Math.min(2, n.querySelectorAll('.move').length);
    });
    return plies % 2 ? 'b' : 'w';
  }

  const normalizeFen = (fen) => {
    const f = (fen || '').trim();
    return !f ? null : f.includes(' ') ? f : `${f} w - - 0 1`;
  };

  // --- engine ----------------------------------------------------------

  // Content scripts can't spawn Workers from chrome-extension:// URLs: fetch
  // both engine files, inline the JS in a Blob, and hand the wasm to the
  // worker by message (its fetch/instantiateStreaming are redirected to it).
  // Names of the message types are randomized per session.
  const MSG_WASM = `${evtPrefix}:wasm`;
  function initEngine() {
    if (worker) return;
    let jsUrl;
    let wasmUrl;
    try {
      jsUrl = chrome.runtime.getURL('engine/stockfish.js');
      wasmUrl = chrome.runtime.getURL('engine/stockfish.wasm');
    } catch {
      return; // extension reloaded: this script is orphaned
    }
    Promise.all([fetch(jsUrl).then((r) => r.text()), fetch(wasmUrl).then((r) => r.arrayBuffer())])
      .then(([js, wasm]) => {
        const code = `
          let bin = null;
          self.addEventListener('message', function once(e) {
            if (!e.data || e.data.type !== ${JSON.stringify(MSG_WASM)}) return;
            bin = new Uint8Array(e.data.buffer);
            self.removeEventListener('message', once);
            start();
          });
          function start() {
            WebAssembly.instantiateStreaming = (_src, imports) => WebAssembly.instantiate(bin, imports);
            self.locateFile = () => 'stockfish.wasm';
            self.fetch = () => Promise.resolve(new Response(bin, {
              status: 200,
              headers: { 'Content-Type': 'application/wasm' }
            }));
            ${js}
          }`;
        const blobUrl = URL.createObjectURL(new Blob([code], { type: 'application/javascript' }));
        worker = new Worker(blobUrl);
        URL.revokeObjectURL(blobUrl);
        worker.onmessage = (e) => onEngineLine(e.data);
        worker.onerror = () => restartEngine();
        worker.postMessage({ type: MSG_WASM, buffer: wasm }, [wasm]);

        // wasm init is async: poke `uci` until it answers `uciok`.
        let tries = 0;
        const poke = setInterval(() => {
          if (!worker || ready) return clearInterval(poke);
          if (tries++ >= 20) {
            clearInterval(poke);
            setStatus(isEn() ? 'Engine failed to start' : 'Engine gagal start');
            return restartEngine();
          }
          worker.postMessage('uci');
        }, 500);
      })
      .catch(() => setStatus(isEn() ? 'Engine failed to load' : 'Engine gagal dimuat'));
  }

  function restartEngine() {
    clearTimeout(watchdog);
    busy = false;
    pondering = false;
    ready = false;
    try { worker?.terminate(); } catch { /* already gone */ }
    worker = null;
    setStatus(isEn() ? 'Restarting engine…' : 'Engine restart…');
    const delay = 800 + Math.round(Math.random() * 600); // human-like restart delay 800-1400ms
    setTimeout(initEngine, delay);
  }

  function onEngineLine(line) {
    if (typeof line !== 'string') return;

    if (line === 'uciok') {
      ready = true;
      activeMultiPv = desiredMultiPv();
      activeElo = settings.elo || 'max';
      worker.postMessage(`setoption name Hash value ${HASH_MB}`);
      worker.postMessage(`setoption name MultiPV value ${activeMultiPv}`);
      worker.postMessage('setoption name UCI_ShowWDL value true');
      applyEloOption(activeElo);
      worker.postMessage('isready');
      setStatus('');
      if (lastFen) analyze(lastFen);
    } else if (line.startsWith('info')) {
      if (pondering) return;
      const mp = line.match(/ multipv (\d+)/);
      const sc = line.match(/ score (cp|mate) (-?\d+)/);
      const pvM = line.match(/ pv (.+)/);
      const pvMoves = pvM ? pvM[1].trim().split(/\s+/).slice(0, 4) : [];
      const wdl = line.match(/ wdl (\d+) (\d+) (\d+)/);
      const dp = line.match(/ depth (\d+)/);
      if (mp && sc && pvMoves.length) {
        found.set(Number(mp[1]), {
          type: sc[1],
          value: Number(sc[2]),
          uci: pvMoves[0],
          reply: pvMoves[1] || '',
          pv: pvMoves.join(' '),
          wdl: wdl ? [Number(wdl[1]), Number(wdl[2]), Number(wdl[3])] : null
        });
      }
      if (dp && busy && !lines.length) setStatus(isEn() ? `Analyzing… depth ${dp[1]}` : `Menganalisis… kedalaman ${dp[1]}`);
      const bestLine = found.get(1);
      if (busy && !pondering && dp && Number(dp[1]) >= 12 && bestLine?.type === 'mate' && Math.abs(bestLine.value) <= 2) {
        worker.postMessage('stop');
      }
    } else if (line.startsWith('bestmove')) {
      clearTimeout(watchdog);
      const wasPonder = pondering;
      pondering = false;
      busy = false;
      if (!wasPonder && busyFen === lastFen) {
        lines = rankLines([...found.entries()].sort((a, b) => a[0] - b[0]).map(([, l]) => l), lastFen);
        checkBlunder();
        setStatus(lines.length ? '' : (isEn() ? 'No legal moves' : 'Tidak ada langkah'));
        draw();
        scheduleAutoMove();
        publishLive();
        if (!isMyTurn(findBoard(), lastFen)) startPonder();
      }
      if (lastFen && busyFen !== lastFen) analyze(lastFen); // moved on while busy
    }
  }

  function applyEloOption(elo) {
    const num = Number(elo);
    if (num >= 1320 && num <= 3190) {
      worker.postMessage('setoption name UCI_LimitStrength value true');
      worker.postMessage(`setoption name UCI_Elo value ${num}`);
    } else {
      worker.postMessage('setoption name UCI_LimitStrength value false');
    }
  }

  const desiredMultiPv = () => {
    const base = settings.maxHints > 0 && settings.maxHints <= 4 ? settings.maxHints : 4;
    return settings.brilliant && base < 3 ? 3 : base;
  };

  function analyze(fen) {
    if (!ready) return;
    if (busy) {
      if (pondering) worker.postMessage('stop'); // abort background ponder for real turn
      return;
    }
    pondering = false;
    busy = true;
    busyFen = fen;
    found.clear();
    const wantPv = desiredMultiPv();
    if (wantPv !== activeMultiPv) {
      activeMultiPv = wantPv;
      worker.postMessage(`setoption name MultiPV value ${wantPv}`);
    }
    if ((settings.elo || 'max') !== activeElo) {
      activeElo = settings.elo || 'max';
      applyEloOption(activeElo);
    }
    if (fen.startsWith('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1')) {
      worker.postMessage('ucinewgame');
      resetGameState(false);
    }
    const { depth, movetime } = MODES[settings.mode] || MODES.balanced;
    const placement = (fen || '').split(' ')[0];
    const nonPawns = (placement.match(/[nbrqNBRQ]/g) || []).length;
    const fullMove = Number((fen || '').split(' ')[5]) || 1;
    const posScale = (fullMove >= 8 && fullMove <= 35 && nonPawns >= 4) ? 1.25 : (nonPawns <= 2 ? 0.75 : 1);
    const jitter = Math.round((Math.random() * 2 - 1) * ENGINE_JITTER_MS);
    let effectiveTime = Math.max(100, Math.round(movetime * posScale) + jitter);
    const sec = getMyClockSeconds();
    if (sec !== null && sec < 10) effectiveTime = Math.min(effectiveTime, 220);
    else if (sec !== null && sec < 25) effectiveTime = Math.min(effectiveTime, 450);
    clearTimeout(watchdog);
    watchdog = setTimeout(() => busy && restartEngine(), effectiveTime + WATCHDOG_SLACK_MS);
    worker.postMessage(`position fen ${fen}`);
    worker.postMessage(`go depth ${depth} movetime ${effectiveTime}`);
  }

  function pickBookMove(fen) {
    if (!settings.openingBook || !fen) return null;
    const entries = BOOK[fen.split(' ')[0]];
    if (!entries?.length) return null;
    const total = entries.reduce((s, [, w]) => s + w, 0);
    let r = Math.random() * total;
    for (const [uci, w] of entries) {
      r -= w;
      if (r <= 0) return uci;
    }
    return entries[0][0];
  }

  // Warm the transposition table on the predicted reply while opponent thinks.
  function startPonder() {
    if (!ready || busy || !settings.ponder || document.hidden || isAnalysisPage()) return;
    const reply = lines[0]?.uci;
    if (!reply || reply.length < 4 || !lastFen) return;
    pondering = true;
    busy = true;
    busyFen = lastFen;
    clearTimeout(watchdog);
    watchdog = setTimeout(() => busy && restartEngine(), PONDER_MS + WATCHDOG_SLACK_MS);
    worker.postMessage(`position fen ${lastFen} moves ${reply}`);
    worker.postMessage(`go depth 20 movetime ${PONDER_MS}`);
  }

  // Score (side to move) -> win chance (Lichess curve; only mate hits 0/100% so arrows stay distinct).
  function winPercent(line) {
    if (!line) return 50;
    if (line.type === 'mate') return line.value > 0 ? 100 : 0;
    const raw = 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * line.value)) - 1);
    return Math.round(Math.min(99, Math.max(1, raw)));
  }

  function evalLabel(fen, line) {
    if (!line) return '0.00';
    const sign = sideToMove(fen) === 'b' ? -1 : 1;
    const whiteAhead = line.value * sign >= 0;
    return line.type === 'mate'
      ? `${whiteAhead ? '+' : '−'}M${Math.abs(line.value)}`
      : `${whiteAhead ? '+' : '−'}${(Math.abs(line.value) / 100).toFixed(2)}`;
  }

  function checkBlunder() {
    if (isAnalysisPage() || isPuzzlePage()) return '';
    const board = findBoard();
    if (!board || !lastFen || !lines.length) return '';
    const myTurn = isMyTurn(board, lastFen);
    if (myTurn) {
      lastPlayerBest = { fen: lastFen, pct: winPercent(lines[0]), uci: lines[0].uci };
      return '';
    }
    if (!lastPlayerBest) return '';
    const nowPct = 100 - winPercent(lines[0]); // opponent to move -> flip to player's POV
    const drop = Math.max(0, lastPlayerBest.pct - nowPct);
    const bestWas = lastPlayerBest.uci;
    lastPlayerBest = null;
    gameScores.push(drop <= 2 ? 100 : drop <= 7 ? 88 : drop <= 17 ? 70 : drop <= 29 ? 42 : 12);
    if (!settings.blunderAlert || drop < 18) return '';
    clearTimeout(alertTimer);
    const tag = drop >= 30 ? 'Blunder' : (isEn() ? 'Mistake' : 'Kesalahan');
    blunderText = `${tag} (−${drop}%) · ${isEn() ? 'Best' : 'Terbaik'}: ${bestWas.slice(0, 2)}→${bestWas.slice(2, 4)}`;
    alertTimer = setTimeout(() => { blunderText = ''; draw(); }, 4500);
    return blunderText;
  }

  function findKing(grid, white) {
    const k = white ? 'K' : 'k';
    for (let r = 0; r < 8; r++) {
      for (let c = 0; c < 8; c++) if (grid[r][c] === k) return [r, c];
    }
    return null;
  }

  function pieceAttacksSq(grid, r, c, tr, tc) {
    const ch = grid[r][c];
    if (!ch) return false;
    const lo = ch.toLowerCase();
    const dr = tr - r, dc = tc - c;
    if (!dr && !dc) return false;
    if (lo === 'p') return dr === (ch === 'P' ? -1 : 1) && Math.abs(dc) === 1;
    if (lo === 'n') return (Math.abs(dr) === 2 && Math.abs(dc) === 1) || (Math.abs(dr) === 1 && Math.abs(dc) === 2);
    if (lo === 'k') return Math.abs(dr) <= 1 && Math.abs(dc) <= 1;
    const diag = Math.abs(dr) === Math.abs(dc);
    const ortho = dr === 0 || dc === 0;
    if ((lo === 'b' && !diag) || (lo === 'r' && !ortho) || (lo === 'q' && !diag && !ortho)) return false;
    const sr = Math.sign(dr), sc = Math.sign(dc);
    for (let nr = r + sr, nc = c + sc; nr !== tr || nc !== tc; nr += sr, nc += sc) {
      if (grid[nr][nc]) return false;
    }
    return true;
  }

  function applyUci(grid, uci) {
    const fc = uci.charCodeAt(0) - 97, fr = 8 - Number(uci[1]);
    const tc = uci.charCodeAt(2) - 97, tr = 8 - Number(uci[3]);
    const ch = grid[fr]?.[fc];
    if (!ch) return null;
    const moverWhite = ch === ch.toUpperCase();
    const lo = ch.toLowerCase();
    const isCastle = lo === 'k' && Math.abs(tc - fc) === 2;
    const isEp = lo === 'p' && fc !== tc && !grid[tr][tc];
    const isCap = Boolean(grid[tr][tc]) || isEp;
    if (isEp) grid[fr][tc] = '';
    grid[tr][tc] = uci[4] ? (moverWhite ? uci[4].toUpperCase() : uci[4].toLowerCase()) : ch;
    grid[fr][fc] = '';
    let rookTo = null;
    if (isCastle) {
      const rf = tc > fc ? 7 : 0;
      const rt = tc > fc ? 5 : 3;
      grid[fr][rt] = grid[fr][rf];
      grid[fr][rf] = '';
      rookTo = [fr, rt];
    }
    return { ch, moverWhite, lo, fr, fc, tr, tc, isCastle, isEp, isCap, rookTo };
  }

  function extractPvItems(fen, uciList) {
    const grid = parseBoard(fen);
    return uciList.map((m) => {
      const dest = m.slice(2, 4);
      const fallback = `${m.slice(0, 2)}→${dest}`;
      if (!grid || m.length < 4) return { p: 'P', m: fallback };
      const fc = m.charCodeAt(0) - 97, fr = 8 - Number(m[1]);
      const tc = m.charCodeAt(2) - 97, tr = 8 - Number(m[3]);
      const ch = grid[fr]?.[fc];
      if (!ch) return { p: 'P', m: fallback };
      const moverWhite = ch === ch.toUpperCase();
      const lo = ch.toLowerCase();

      // Disambiguate when another unpinned identical piece can also reach (tr, tc).
      let dis = '';
      if (lo !== 'p' && lo !== 'k') {
        const peers = [];
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            if ((r !== fr || c !== fc) && grid[r][c] === ch && pieceAttacksSq(grid, r, c, tr, tc)) {
              const test = grid.map((row) => row.slice());
              test[tr][tc] = ch;
              test[r][c] = '';
              const mk = findKing(test, moverWhite);
              if (!mk || !isSquareAttacked(test, mk[0], mk[1], !moverWhite)) peers.push([r, c]);
            }
          }
        }
        if (peers.length) {
          const sameFile = peers.some(([, c]) => c === fc);
          const sameRank = peers.some(([r]) => r === fr);
          dis = sameFile && sameRank ? m.slice(0, 2) : sameFile ? m[1] : m[0];
        }
      }

      const mv = applyUci(grid, m);
      const ek = findKing(grid, !moverWhite);
      const chk = ek && isSquareAttacked(grid, ek[0], ek[1], moverWhite) ? '+' : '';
      const promo = m[4] ? `=${m[4].toUpperCase()}` : '';
      if (mv.isCastle) return { p: '', m: `${tc > fc ? 'O-O' : 'O-O-O'}${chk}` };
      if (lo === 'p') return { p: ch, m: `${mv.isCap ? `${m[0]}x` : ''}${dest}${promo}${chk}` };
      return { p: ch, m: `${dis}${mv.isCap ? 'x' : ''}${dest}${chk}` };
    });
  }

  function publishLive() {
    if (!lines.length || !lastFen) return;
    const l = lines[0];
    const sign = sideToMove(lastFen) === 'b' ? -1 : 1;
    let wdl = null;
    if (l.wdl) {
      const [w, d, loss] = sign === 1 ? l.wdl : [l.wdl[2], l.wdl[1], l.wdl[0]];
      const wp = Math.round(w / 10);
      const dp = Math.round(d / 10);
      wdl = [wp, dp, Math.max(0, 100 - wp - dp)];
    }
    const isPuzzle = isPuzzlePage();
    const placement = lastFen.split(' ')[0];
    if (!isPuzzle && ECO[placement]) currentOpening = ECO[placement];
    const pct = sign === 1 ? winPercent(l) : 100 - winPercent(l);
    const pvMoves = (l.pv || l.uci || '').split(' ').filter((m) => m.length >= 4).slice(0, 4);
    const pvItems = extractPvItems(lastFen, pvMoves.length ? pvMoves : [l.uci]);
    const best = pvItems[0]?.m || `${l.uci.slice(0, 2)}→${l.uci.slice(2, 4)}`;
    const bestPiece = pvItems[0]?.p || '';
    const accuracy = gameScores.length ? Math.round(gameScores.reduce((a, b) => a + b, 0) / gameScores.length) : null;
    const tactic = (l.type === 'mate' && Math.abs(l.value) === 1) ? '' : detectTactic(lastFen, l.uci);
    try {
      chrome.storage?.local?.set({
        xcLive: {
          eval: evalLabel(lastFen, l),
          pct,
          mate: l.type === 'mate',
          best,
          bestPiece,
          pvItems,
          fen: lastFen,
          brilliant: !!l.brilliant,
          tactic,
          accuracy,
          wdl,
          opening: isPuzzle ? '' : currentOpening
        }
      });
    } catch { /* extension reloaded in another tab */ }
  }

  // Auto: more arrows when winning, fewer when close (1–4). maxHints <= 4 caps it.
  function hintCount() {
    if (!lines.length) return 0;
    const pct = winPercent(lines[0]);
    const auto = pct >= 75 ? 4 : pct >= 60 ? 3 : pct >= 48 ? 2 : 1;
    const cap = settings.maxHints > 0 && settings.maxHints <= 4 ? settings.maxHints : 4;
    return Math.min(auto, cap);
  }

  // --- overlay ---------------------------------------------------------

  // Keep generic overlay classes so content.css applies without a DOM <style> tag.
  const cls = (name) => `xc-${name}`;

  const isAnalysisPage = () => /\/(analysis|game-review)(\/|$)/.test(location.pathname);
  const isPuzzlePage = () => /\/puzzles(\/|$)/.test(location.pathname);
  const isBoardPage = () => /\/(game\/|play\/(computer|online|arena)|analysis|game-review|puzzles)/.test(location.pathname);

  function ensureOverlay() {
    const board = findBoard();
    if (!board) return null;
    if (overlay?.host.isConnected && overlay.board === board) return overlay;
    document.querySelectorAll('.xc-overlay').forEach((el) => el.remove());

    const host = document.createElement('div');
    host.className = cls('overlay');
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('class', cls('svg'));

    const note = document.createElement('div');
    note.className = cls('note');
    host.append(svg, note);

    if (getComputedStyle(board).position === 'static') board.style.position = 'relative';
    board.appendChild(host);
    overlay = { board, host, svg, note };
    return overlay;
  }

  // chess.com marks a flipped board with `flipped`; otherwise look for where the "1" rank label sits.
  function isFlipped(board) {
    if (board.classList.contains('flipped')) return true;
    const top = board.getBoundingClientRect();
    for (const c of board.querySelectorAll('[class*="coordinate"], .coords')) {
      if (c.textContent.trim() !== '1') continue;
      const r = c.getBoundingClientRect();
      if (r.width || r.height) return r.bottom < top.top + top.height * 0.75;
    }
    return false;
  }

  function squareCenter(board, rect, sq) {
    const file = sq.charCodeAt(0) - 96;
    const rank = Number(sq[1]);
    for (const el of board.querySelectorAll(`.square-${file}${rank}`)) {
      const r = el.getBoundingClientRect();
      if (r.width && r.height) return { x: r.left - rect.left + r.width / 2, y: r.top - rect.top + r.height / 2 };
    }
    // Empty square: lay the grid out by orientation.
    const flip = isFlipped(board);
    return {
      x: ((flip ? 8 - file : file - 1) + 0.5) * (rect.width / 8),
      y: ((flip ? rank - 1 : 8 - rank) + 0.5) * (rect.height / 8)
    };
  }

  // One closed polygon: shaft (mitred 90° bend for knights) plus the head.
  function arrowShape(from, to, uci, sq) {
    const len = Math.hypot(to.x - from.x, to.y - from.y);
    if (len < 8) return null;
    const df = Math.abs(uci.charCodeAt(0) - uci.charCodeAt(2));
    const dr = Math.abs(Number(uci[1]) - Number(uci[3]));
    const bend = settings.knightL && df + dr === 3 && df * dr === 2;

    const w = sq * 0.075; // shaft half-width
    const hw = sq * 0.19; // head half-width
    const headLen = Math.min(sq * 0.36, len * 0.45);
    const unit = (x, y) => { const l = Math.hypot(x, y) || 1; return { x: x / l, y: y / l }; };
    const perp = (d) => ({ x: -d.y, y: d.x });

    const corner = bend ? (df === 2 ? { x: to.x, y: from.y } : { x: from.x, y: to.y }) : null;
    const d1 = unit((corner || to).x - from.x, (corner || to).y - from.y);
    const d2 = bend ? unit(to.x - corner.x, to.y - corner.y) : d1;
    const p1 = perp(d1);
    const p2 = perp(d2);
    const s = { x: from.x + d1.x * sq * 0.12, y: from.y + d1.y * sq * 0.12 };
    const b = { x: to.x - d2.x * headLen, y: to.y - d2.y * headLen };
    const pt = (o, p, k) => ({ x: o.x + p.x * k, y: o.y + p.y * k });

    const mid = bend
      ? [
          { x: corner.x + (p1.x + p2.x) * w, y: corner.y + (p1.y + p2.y) * w },
          pt(b, p2, w), pt(b, p2, hw), to, pt(b, p2, -hw), pt(b, p2, -w),
          { x: corner.x - (p1.x + p2.x) * w, y: corner.y - (p1.y + p2.y) * w }
        ]
      : [pt(b, p1, w), pt(b, p1, hw), to, pt(b, p1, -hw), pt(b, p1, -w)];
    return {
      dir: d2,
      corner,
      start: s,
      base: b,
      head: [pt(b, p2, hw), to, pt(b, p2, -hw)],
      points: [pt(s, p1, w), ...mid, pt(s, p1, -w)]
    };
  }

  const collides = (x, y, size, taken) =>
    taken.some((o) => Math.abs(x - o.x) < (size + o.s) * 0.95 && Math.abs(y - o.y) < (size + o.s) * 0.9);

  function drawStyledArrow(svg, from, to, color, sq, uci, idTag, isThreat = false) {
    const style = String(settings.arrowStyle || '1');
    const shape = arrowShape(from, to, uci, sq);
    if (!shape) return null;
    const pts = shape.points;
    const elNS = (tag, attrs) => {
      const n = document.createElementNS(SVG, tag);
      Object.entries(attrs).forEach(([k, v]) => n.setAttribute(k, v));
      if (isThreat) {
        if (tag === 'polygon') {
          if (style === '5') {
            n.setAttribute('opacity', '0.78');
          } else if (style === '6') {
            n.setAttribute('stroke-dasharray', `${(sq * 0.1).toFixed(1)} ${(sq * 0.07).toFixed(1)}`);
            n.setAttribute('opacity', '0.78');
          } else {
            n.setAttribute('fill-opacity', '0.24');
            n.setAttribute('stroke', color.fill);
            n.setAttribute('stroke-width', Math.max(1.5, sq * 0.032).toFixed(1));
            n.setAttribute('stroke-linejoin', 'round');
            n.setAttribute('opacity', '0.88');
          }
        } else if (tag === 'path' || tag === 'polyline' || (tag === 'circle' && attrs.fill === 'none')) {
          n.setAttribute('stroke-dasharray', `${(sq * 0.12).toFixed(1)} ${(sq * 0.08).toFixed(1)}`);
          n.setAttribute('opacity', '0.76');
        } else if (tag === 'circle') {
          n.setAttribute('opacity', '0.76');
        }
      }
      return n;
    };
    const polyPts = pts.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' ');
    const dPerp = { x: -shape.dir.y, y: shape.dir.x };
    const pathTo = (endPt) => shape.corner
      ? `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${shape.corner.x.toFixed(1)} ${shape.corner.y.toFixed(1)} L ${endPt.x.toFixed(1)} ${endPt.y.toFixed(1)}`
      : `M ${from.x.toFixed(1)} ${from.y.toFixed(1)} L ${endPt.x.toFixed(1)} ${endPt.y.toFixed(1)}`;

    if (style === '2') {
      // 2: Ramping Minimal
      const slim = arrowShape(from, to, uci, sq * 0.65);
      svg.appendChild(elNS('polygon', { points: slim.points.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), fill: color.fill, opacity: '0.92' }));
    } else if (style === '3') {
      // 3: Neon Glow
      svg.appendChild(elNS('polygon', {
        points: polyPts, fill: color.fill, stroke: '#fff', 'stroke-width': '1', 'stroke-linejoin': 'round',
        opacity: '0.92', style: `filter:drop-shadow(0 0 6px ${color.fill})`
      }));
    } else if (style === '4') {
      // 4: Kapsul / Pill (rounded stroke)
      svg.appendChild(elNS('polygon', {
        points: polyPts, fill: color.fill, stroke: color.fill,
        'stroke-width': (sq * 0.08).toFixed(1), 'stroke-linejoin': 'round', opacity: '0.82'
      }));
    } else if (style === '5') {
      // 5: Putus-putus (supports L-bend)
      svg.appendChild(elNS('path', {
        d: pathTo(shape.base), fill: 'none', stroke: color.fill,
        'stroke-width': (sq * 0.11).toFixed(1), 'stroke-dasharray': `${(sq * 0.14).toFixed(1)} ${(sq * 0.09).toFixed(1)}`,
        'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.9'
      }));
      svg.appendChild(elNS('polygon', {
        points: shape.head.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), fill: color.fill, opacity: '0.95'
      }));
    } else if (style === '6') {
      // 6: Hollow / Garis tepi
      svg.appendChild(elNS('polygon', {
        points: polyPts, fill: 'none', stroke: color.fill,
        'stroke-width': Math.max(2, sq * 0.055).toFixed(1), 'stroke-linejoin': 'round', opacity: '0.95'
      }));
    } else if (style === '7') {
      // 7: Gradasi ekor pudar
      let defs = svg.querySelector('defs');
      if (!defs) { defs = document.createElementNS(SVG, 'defs'); svg.appendChild(defs); }
      const gid = `${evtPrefix}-g-${idTag}-${uci}`;
      const lg = elNS('linearGradient', { id: gid, gradientUnits: 'userSpaceOnUse', x1: from.x, y1: from.y, x2: to.x, y2: to.y });
      const op = isThreat ? 0.8 : 1;
      lg.appendChild(elNS('stop', { offset: '0%', 'stop-color': color.fill, 'stop-opacity': String(0.18 * op) }));
      lg.appendChild(elNS('stop', { offset: '100%', 'stop-color': color.fill, 'stop-opacity': String(0.95 * op) }));
      defs.appendChild(lg);
      svg.appendChild(elNS('polygon', { points: polyPts, fill: `url(#${gid})` }));
    } else if (style === '8') {
      // 8: Tactical Chevron (supports L-bend)
      svg.appendChild(elNS('path', {
        d: pathTo(to), fill: 'none', stroke: color.fill,
        'stroke-width': (sq * 0.09).toFixed(1), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.9'
      }));
      const arm = sq * 0.24;
      const pL = { x: to.x - shape.dir.x * arm + dPerp.x * arm * 0.85, y: to.y - shape.dir.y * arm + dPerp.y * arm * 0.85 };
      const pR = { x: to.x - shape.dir.x * arm - dPerp.x * arm * 0.85, y: to.y - shape.dir.y * arm - dPerp.y * arm * 0.85 };
      svg.appendChild(elNS('polyline', {
        points: `${pL.x.toFixed(1)},${pL.y.toFixed(1)} ${to.x.toFixed(1)},${to.y.toFixed(1)} ${pR.x.toFixed(1)},${pR.y.toFixed(1)}`,
        fill: 'none', stroke: color.fill, 'stroke-width': (sq * 0.09).toFixed(1), 'stroke-linecap': 'round', 'stroke-linejoin': 'round'
      }));
    } else if (style === '9') {
      // 9: Laser tipis + cincin target (supports L-bend)
      svg.appendChild(elNS('path', {
        d: pathTo(to), fill: 'none', stroke: color.fill,
        'stroke-width': (sq * 0.06).toFixed(1), 'stroke-linecap': 'round', 'stroke-linejoin': 'round', opacity: '0.88'
      }));
      svg.appendChild(elNS('circle', {
        cx: to.x.toFixed(1), cy: to.y.toFixed(1), r: (sq * 0.22).toFixed(1),
        fill: 'none', stroke: color.fill, 'stroke-width': (sq * 0.065).toFixed(1)
      }));
      svg.appendChild(elNS('circle', { cx: to.x.toFixed(1), cy: to.y.toFixed(1), r: (sq * 0.08).toFixed(1), fill: color.fill }));
    } else if (style === '10') {
      // 10: Tapered (follows L-corner if knight)
      const hw = sq * 0.21;
      const b = shape.base;
      const cw = sq * 0.045;
      const cp = shape.corner ? { x: -shape.dir.y, y: shape.dir.x } : null;
      const tp = shape.corner
        ? [
            from,
            { x: shape.corner.x + cp.x * cw, y: shape.corner.y + cp.y * cw },
            { x: b.x + dPerp.x * sq * 0.09, y: b.y + dPerp.y * sq * 0.09 },
            { x: b.x + dPerp.x * hw, y: b.y + dPerp.y * hw },
            to,
            { x: b.x - dPerp.x * hw, y: b.y - dPerp.y * hw },
            { x: b.x - dPerp.x * sq * 0.09, y: b.y - dPerp.y * sq * 0.09 },
            { x: shape.corner.x - cp.x * cw, y: shape.corner.y - cp.y * cw }
          ]
        : [
            from,
            { x: b.x + dPerp.x * sq * 0.09, y: b.y + dPerp.y * sq * 0.09 },
            { x: b.x + dPerp.x * hw, y: b.y + dPerp.y * hw },
            to,
            { x: b.x - dPerp.x * hw, y: b.y - dPerp.y * hw },
            { x: b.x - dPerp.x * sq * 0.09, y: b.y - dPerp.y * sq * 0.09 }
          ];
      svg.appendChild(elNS('polygon', { points: tp.map((p) => `${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(' '), fill: color.fill, opacity: '0.9' }));
    } else {
      // 1: Klasik Tajam
      svg.appendChild(elNS('polygon', {
        points: polyPts, fill: color.fill, stroke: color.rim,
        'stroke-width': Math.max(1.5, sq * 0.035).toFixed(1), 'stroke-linejoin': 'round', 'paint-order': 'stroke', opacity: '0.88'
      }));
    }
    return shape;
  }

  function addArrow(svg, from, to, color, sq, uci, text, taken, rankIdx = 0) {
    const shape = drawStyledArrow(svg, from, to, color, sq, uci, rankIdx);
    if (!shape || !text) return;

    // Win% tag beside the head; walk outward until it clears the other tags.
    const size = Math.max(10, sq * 0.22);
    const px = -shape.dir.y;
    const py = shape.dir.x;
    const off = sq * 0.19 + size;
    const vb = svg.viewBox.baseVal;
    let x = to.x + px * off;
    let y = to.y + py * off;
    if (collides(x, y, size, taken)) { x = to.x - px * off; y = to.y - py * off; }
    for (let k = 1; k <= 6 && collides(x, y, size, taken); k++) {
      const free = [[1, 1], [-1, 1], [1, -1], [-1, -1]]
        .map(([sx, sy]) => ({ x: to.x + sx * px * off, y: to.y + sx * py * off + sy * k * size * 1.1 }))
        .find((c) => !collides(c.x, c.y, size, taken));
      if (free) ({ x, y } = free);
    }
    x = Math.min(Math.max(x, size), Math.max(size, vb.width - size));
    y = Math.min(Math.max(y, size), Math.max(size, vb.height - size));
    taken.push({ x, y, s: size });

    const t = document.createElementNS(SVG, 'text');
    const attrs = {
      x: x.toFixed(1), y: y.toFixed(1), 'text-anchor': 'middle', 'dominant-baseline': 'central',
      'font-size': size.toFixed(1), 'font-weight': 700, 'font-family': 'ui-monospace, Consolas, monospace',
      fill: color.fill, stroke: 'rgba(0,0,0,.8)', 'stroke-width': (size * 0.22).toFixed(1),
      'stroke-linejoin': 'round', 'paint-order': 'stroke'
    };
    Object.entries(attrs).forEach(([k, v]) => t.setAttribute(k, v));
    t.textContent = text;
    svg.appendChild(t);
  }

  // --- brilliant (!!) candidate detector -------------------------------

  const PIECE_VAL = { p: 1, n: 3, b: 3, r: 5, q: 9, k: 99 };

  function parseBoard(fen) {
    const rows = (fen || '').split(' ')[0].split('/');
    if (rows.length !== 8) return null;
    return rows.map((r) => {
      const out = [];
      for (const ch of r) {
        if (ch >= '1' && ch <= '8') out.push(...Array(Number(ch)).fill(''));
        else out.push(ch);
      }
      return out;
    });
  }

  function isSquareAttacked(grid, r, c, byWhite) {
    const pDir = byWhite ? 1 : -1;
    for (const dc of [-1, 1]) {
      const pr = r + pDir;
      const pc = c + dc;
      if (pr >= 0 && pr < 8 && pc >= 0 && pc < 8 && grid[pr][pc] === (byWhite ? 'P' : 'p')) return true;
    }
    const kn = byWhite ? 'N' : 'n';
    for (const [dr, dc] of [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]) {
      const nr = r + dr;
      const nc = c + dc;
      if (nr >= 0 && nr < 8 && nc >= 0 && nc < 8 && grid[nr][nc] === kn) return true;
    }
    for (let dr = -1; dr <= 1; dr++) {
      for (let dc = -1; dc <= 1; dc++) {
        if (!dr && !dc) continue;
        const diag = dr && dc;
        for (let k = 1; k < 8; k++) {
          const nr = r + dr * k;
          const nc = c + dc * k;
          if (nr < 0 || nr >= 8 || nc < 0 || nc >= 8) break;
          const ch = grid[nr][nc];
          if (!ch) continue;
          const isW = ch === ch.toUpperCase();
          if (isW === byWhite) {
            const lo = ch.toLowerCase();
            if (k === 1 && lo === 'k') return true;
            if (lo === 'q' || (diag ? lo === 'b' : lo === 'r')) return true;
          }
          break;
        }
      }
    }
    return false;
  }

  // A move is a sacrifice candidate if a non-pawn piece lands on an enemy-attacked
  // square and is either undefended or attacked by a lower-value piece.
  function isSacrifice(fen, uci) {
    const grid = parseBoard(fen);
    if (!grid || !uci || uci.length < 4) return false;
    const fc = uci.charCodeAt(0) - 97;
    const fr = 8 - Number(uci[1]);
    const tc = uci.charCodeAt(2) - 97;
    const tr = 8 - Number(uci[3]);
    if (fc < 0 || fc > 7 || fr < 0 || fr > 7 || tc < 0 || tc > 7 || tr < 0 || tr > 7) return false;
    const mover = grid[fr][fc];
    if (!mover) return false;
    const mVal = PIECE_VAL[mover.toLowerCase()] || 0;
    if (mVal < 3 || mVal > 9) return false;
    const capVal = grid[tr][tc] ? PIECE_VAL[grid[tr][tc].toLowerCase()] || 0 : 0;
    if (capVal >= mVal) return false;
    const next = grid.map((row) => row.slice());
    applyUci(next, uci);
    const enemyIsWhite = sideToMove(fen) === 'b';
    if (!isSquareAttacked(next, tr, tc, enemyIsWhite)) return false;
    return !isSquareAttacked(next, tr, tc, !enemyIsWhite) || capVal === 0;
  }

  function detectTactic(fen, uci) {
    const grid = parseBoard(fen);
    if (!grid || !uci || uci.length < 4) return '';
    const fc = uci.charCodeAt(0) - 97, fr = 8 - Number(uci[1]);
    const tc = uci.charCodeAt(2) - 97, tr = 8 - Number(uci[3]);
    if (fc < 0 || fc > 7 || fr < 0 || fr > 7 || tc < 0 || tc > 7 || tr < 0 || tr > 7) return '';
    const mover = grid[fr][fc];
    if (!mover) return '';
    const moverWhite = mover === mover.toUpperCase();
    const next = grid.map((r) => r.slice());
    const mv = applyUci(next, uci);
    const lo = (uci[4] || mover).toLowerCase();
    const mVal = PIECE_VAL[lo] || 1;

    // 0. Double check & discovered check (evaluate on `next` without unblocking batteries)
    const ek = findKing(next, !moverWhite);
    if (ek && isSquareAttacked(next, ek[0], ek[1], moverWhite)) {
      const rt = mv?.rookTo;
      const direct = pieceAttacksSq(next, tr, tc, ek[0], ek[1]) ||
        (rt ? pieceAttacksSq(next, rt[0], rt[1], ek[0], ek[1]) : false);
      let other = false;
      for (let r = 0; r < 8 && !other; r++) {
        for (let c = 0; c < 8 && !other; c++) {
          if ((r === tr && c === tc) || (rt && r === rt[0] && c === rt[1])) continue;
          const p = next[r][c];
          if (p && (p === p.toUpperCase()) === moverWhite && pieceAttacksSq(next, r, c, ek[0], ek[1])) other = true;
        }
      }
      if (direct && other) return 'doubleCheck';
      if (!direct && other) return 'discovered';
    }

    // 1. Fork: piece attacks >=2 higher-value or undefended enemy pieces (or King)
    const attacked = [];
    const dirs = lo === 'n'
      ? [[-2, -1], [-2, 1], [-1, -2], [-1, 2], [1, -2], [1, 2], [2, -1], [2, 1]]
      : [[-1, -1], [-1, 0], [-1, 1], [0, -1], [0, 1], [1, -1], [1, 0], [1, 1]];
    for (const [dr, dc] of dirs) {
      if (lo === 'p' && (dr !== (moverWhite ? -1 : 1) || Math.abs(dc) !== 1)) continue;
      if (lo === 'b' && (!dr || !dc)) continue;
      if (lo === 'r' && (dr && dc)) continue;
      const maxK = (lo === 'n' || lo === 'k' || lo === 'p') ? 1 : 7;
      let firstEnemy = null;
      for (let k = 1; k <= maxK; k++) {
        const nr = tr + dr * k, nc = tc + dc * k;
        if (nr < 0 || nr > 7 || nc < 0 || nc > 7) break;
        const ch = next[nr][nc];
        if (!ch) continue;
        if ((ch === ch.toUpperCase()) === moverWhite) break;
        const eVal = PIECE_VAL[ch.toLowerCase()] || 1;
        if (!firstEnemy) {
          firstEnemy = { r: nr, c: nc, val: eVal };
          if (eVal > mVal || (eVal >= 3 && !isSquareAttacked(next, nr, nc, !moverWhite))) attacked.push(firstEnemy);
        } else {
          if (eVal >= 5 && eVal > firstEnemy.val) return 'pin';
          if (firstEnemy.val >= 5 && eVal >= 3 && firstEnemy.val > eVal) return 'skewer';
          break;
        }
        if (maxK === 1) break;
      }
    }
    if (attacked.length >= 2) return 'fork';
    const captured = grid[tr][tc];
    if (captured && (captured === captured.toUpperCase()) !== moverWhite) {
      const capVal = PIECE_VAL[captured.toLowerCase()] || 1;
      if (capVal >= 3 && !isSquareAttacked(next, tr, tc, !moverWhite)) return 'hanging';
    }
    return '';
  }

  function getMyClockSeconds() {
    const el = document.querySelector('.clock-bottom .clock-time-monospace, .clock-bottom, [data-cy="clock-bottom"]');
    const txt = (el?.textContent || '').trim();
    const m = txt.match(/(\d+):(\d+(?:\.\d+)?)/);
    return m ? Number(m[1]) * 60 + Number(m[2]) : null;
  }

  function rankLines(rawLines, fen) {
    if (!settings.brilliant || rawLines.length < 1) return rawLines;
    const fullMove = Number((fen || '').split(' ')[5]) || 1;
    if (fullMove <= 3) return rawLines;
    const best = rawLines[0];
    const bestCp = best.type === 'mate' ? (best.value > 0 ? 10000 : -10000) : best.value;
    if (bestCp < -25 || bestCp > 400) return rawLines; // only competitive positions, not already winning big
    let picked = -1;
    for (let i = 0; i < rawLines.length; i++) {
      const l = rawLines[i];
      const cp = l.type === 'mate' ? (l.value > 0 ? 10000 : -10000) : l.value;
      const safe = best.type === 'mate' ? (l.type === 'mate' && l.value > 0) : (bestCp - cp <= 25 && cp >= -15);
      if (safe && isSacrifice(fen, l.uci)) { picked = i; break; }
    }
    if (picked < 0) return rawLines;
    const out = rawLines.map((l, idx) => (idx === picked ? { ...l, brilliant: true } : l));
    if (picked > 0) {
      const [br] = out.splice(picked, 1);
      out.unshift(br);
    }
    return out;
  }

  function isMyTurn(board, fen) {
    const ds = board?.dataset?.[DATA_COLOR];
    const myColor = ds === 'w' || ds === 'b' ? ds : (isFlipped(board) ? 'b' : 'w');
    return sideToMove(fen) === myColor;
  }

  function playUciMove(uci, fenSnap, hesitateSq = null) {
    const board = findBoard();
    if (!board || !uci || uci.length < 4) return false;
    lastMovedFen = fenSnap;
    const detail = { from: uci.slice(0, 2), to: uci.slice(2, 4), fen: fenSnap };
    if (uci[4]) detail.promotion = uci[4];
    if (hesitateSq && hesitateSq !== detail.from) detail.hesitate = hesitateSq;
    window.postMessage({ t: `${evtPrefix}-move`, d: detail }, '*');
    return true;
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window || e.data?.t !== `${evtPrefix}-move-result`) return;
    const { ok, fen, stale } = e.data.d || {};
    if (ok && fen) {
      lastMovedFen = fen;
      moveRetries = 0;
      return;
    }
    if (stale) return;
    // Move was rejected (e.g. game modal still open): retry up to twice on the same position.
    if (lastMovedFen === fen) lastMovedFen = null;
    if (++moveRetries > 2) return;
    if (settings.enabled && settings.autoMove && fen && fen === lastFen) {
      clearTimeout(autoTimer);
      autoTimer = setTimeout(scheduleAutoMove, 1000);
    }
  });

  function pickHumanMove(candLines, fen) {
    if (!candLines?.length) return null;
    const best = candLines[0];
    const bookUci = pickBookMove(fen);
    if (bookUci) {
      const hit = candLines.find((l) => l.uci === bookUci);
      if (hit && best.type === 'cp' && hit.type === 'cp' && best.value - hit.value <= 35) return hit.uci;
    }
    if ((settings.elo || 'max') !== 'max' && candLines.length >= 2 && best.type === 'cp' && candLines[1].type === 'cp') {
      const gap = best.value - candLines[1].value;
      if (gap >= 0 && gap <= 15 && Math.random() < 0.2) return candLines[1].uci;
    }
    return best.uci;
  }

  function scheduleAutoMove() {
    clearTimeout(autoTimer);
    autoTimer = null;
    if (!settings.enabled || !settings.autoMove || !lines.length || isAnalysisPage()) return;
    const board = findBoard();
    if (!board || !lastFen || lastMovedFen === lastFen || !isMyTurn(board, lastFen)) return;
    const uci = pickHumanMove(lines, lastFen);
    if (!uci || uci.length < 4) return;
    const [lo, hi] = DELAYS[settings.autoDelay] || DELAYS.natural;
    const fullMove = Number((lastFen || '').split(' ')[5]) || 1;
    const sec = getMyClockSeconds();
    if (sec !== null && (initialClockSec === null || (fullMove <= 2 && sec > initialClockSec))) {
      initialClockSec = sec;
    }
    const gapCp = lines.length >= 2 && lines[0].type === 'cp' && lines[1].type === 'cp'
      ? Math.abs(lines[0].value - lines[1].value)
      : 999;
    const bell = (Math.random() + Math.random()) / 2;
    let wait = lo + bell * (hi - lo);
    if (settings.autoDelay !== 'fast') {
      const grid = parseBoard(lastFen);
      const tc = uci.charCodeAt(2) - 97, tr = 8 - Number(uci[3]);
      const isCapture = !!(grid?.[tr]?.[tc]);
      if (fullMove <= 5) wait *= 0.55;
      else if (lines.length === 1 || gapCp >= 280) wait *= 0.55;
      else if (isCapture) wait *= 0.65;
      else if (lines[0]?.type === 'mate' || fullMove > 32) wait *= 0.72;
      else {
        if (fullMove >= 8 && fullMove <= 30 && gapCp <= 25) wait *= 1.25;
        const r = Math.random();
        if (r < 0.12) wait = 450 + Math.random() * 320;
        else if (r > 0.84) wait += 900 + Math.random() * 1400;
      }
      // Auto-adapt tempo to time control (Bullet <= 90s, Blitz <= 330s, Rapid > 330s)
      if (initialClockSec !== null) {
        if (initialClockSec <= 90) wait *= 0.42;
        else if (initialClockSec <= 330) wait *= 0.72;
      }
    }
    if (sec !== null && sec < 10) {
      wait = Math.round(140 + Math.random() * 180);
    } else if (sec !== null && sec < 25) {
      wait = Math.round(250 + Math.random() * 300);
    } else {
      wait = Math.round(Math.max(160, wait));
    }
    const altSq = (fullMove >= 8 && fullMove <= 30 && gapCp <= 30 && lines.length >= 2 &&
      (sec === null || sec > 25) && Math.random() < 0.12)
      ? lines[1].uci.slice(0, 2)
      : null;
    const fenSnap = lastFen;
    autoTimer = setTimeout(() => {
      autoTimer = null;
      if (!settings.enabled || !settings.autoMove || lastFen !== fenSnap) return;
      playUciMove(uci, fenSnap, altSq);
    }, wait);
  }

  function drawSquareHighlights(svg, board, rect, uci) {
    if (!settings.highlightSq || !uci || uci.length < 4) return;
    const cw = rect.width / 8;
    const ch = rect.height / 8;
    for (const sq of [uci.slice(0, 2), uci.slice(2, 4)]) {
      const c = squareCenter(board, rect, sq);
      const el = document.createElementNS(SVG, 'rect');
      el.setAttribute('x', (c.x - cw / 2).toFixed(1));
      el.setAttribute('y', (c.y - ch / 2).toFixed(1));
      el.setAttribute('width', cw.toFixed(1));
      el.setAttribute('height', ch.toFixed(1));
      el.setAttribute('fill', activeColors()[0].fill);
      el.setAttribute('opacity', '0.20');
      svg.appendChild(el);
    }
  }

  function drawThreatArrow(svg, board, rect, replyUci, sq) {
    if (!settings.showThreat || !replyUci || replyUci.length < 4) return;
    const from = squareCenter(board, rect, replyUci.slice(0, 2));
    const to = squareCenter(board, rect, replyUci.slice(2, 4));
    drawStyledArrow(svg, from, to, THREAT_COLOR, sq * 0.68, replyUci, 'threat', true);
  }

  function draw() {
    const ov = ensureOverlay();
    if (!ov) return;
    const rect = ov.board.getBoundingClientRect();
    ov.svg.setAttribute('viewBox', `0 0 ${Math.max(1, rect.width)} ${Math.max(1, rect.height)}`);
    ov.svg.replaceChildren();
    ov.note.textContent = settings.enabled ? (blunderText || status) : '';
    ov.note.dataset.kind = blunderText ? (/blunder/i.test(blunderText) ? 'blunder' : 'mistake') : '';

    if (!settings.enabled || !lines.length) return;
    drawSquareHighlights(ov.svg, ov.board, rect, lines[0]?.uci);
    const sq = Math.min(rect.width, rect.height) / 8;
    drawThreatArrow(ov.svg, ov.board, rect, lines[0]?.reply, sq);
    const taken = [];
    const palette = activeColors();
    const moveTag = (line) => {
      if (line.type === 'mate') return `${line.value > 0 ? 'M' : '−M'}${Math.abs(line.value)}`;
      if (Math.abs(line.value) >= 800) return `${line.value >= 0 ? '+' : '−'}${(Math.abs(line.value) / 100).toFixed(1)}`;
      return `${winPercent(line)}%`;
    };
    lines.slice(0, hintCount()).forEach((line, i) => {
      if (line.uci.length < 4) return;
      const color = line.brilliant ? BRILLIANT_COLOR : palette[i];
      const tag = settings.showPercent
        ? `${line.brilliant ? '!! ' : ''}${moveTag(line)}`
        : (line.brilliant ? '!!' : '');
      addArrow(
        ov.svg,
        squareCenter(ov.board, rect, line.uci.slice(0, 2)),
        squareCenter(ov.board, rect, line.uci.slice(2, 4)),
        color, sq, line.uci, tag, taken, i
      );
    });
  }

  function setStatus(text) {
    if (status === text) return;
    status = text;
    draw();
  }

  // --- wiring ----------------------------------------------------------

  function pollInterval() {
    const jitter = 1 + (Math.random() * 2 - 1) * POLL_JITTER;
    return Math.round(POLL_MS * jitter);
  }

  function resetGameState(clearBoard = false) {
    if (clearBoard) {
      lastFen = null;
      pendingFen = null;
      lastMovedFen = null;
    }
    moveRetries = 0;
    lastPlayerBest = null;
    gameScores = [];
    currentOpening = '';
    initialClockSec = null;
    blunderText = '';
  }

  function pollTick() {
    try {
      if (!settings.enabled) return;
      if (location.href !== lastHref) {
        lastHref = location.href;
        resetGameState(true);
      }
      if (!isBoardPage() || !findBoard()) {
        if (lastFen || lines.length) {
          lastFen = null;
          lines = [];
          draw();
          try { chrome.storage?.local?.remove('xcLive'); } catch { /* orphaned */ }
        }
        return setStatus(isBoardPage() ? (isEn() ? 'Board not found' : 'Papan belum ketemu') : '');
      }
      window.postMessage(`${evtPrefix}-ping`, '*');
      const fen = normalizeFen(fenFromGame() || fenFromDom());
      if (!fen || fen === lastFen) return;
      // Wait for the position to settle so animations don't restart the search.
      if (fen !== pendingFen) {
        pendingFen = fen;
        pendingSince = Date.now();
        return;
      }
      if (Date.now() - pendingSince < SETTLE_MS) return;
      lastFen = fen;
      moveRetries = 0;
      if (lastMovedFen !== fen) lastMovedFen = null;
      if (!ready) {
        setStatus(isEn() ? 'Preparing engine…' : 'Engine menyiapkan diri…');
        return initEngine();
      }
      setStatus(isEn() ? 'Analyzing…' : 'Menganalisis…');
      analyze(fen);
    } finally {
      setTimeout(pollTick, pollInterval());
    }
  }
  setTimeout(pollTick, pollInterval());

  const relayout = () => {
    if (overlay?.board.isConnected && lines.length) draw();
  };
  window.addEventListener('resize', relayout);
  new ResizeObserver(relayout).observe(document.documentElement);

  let mode = settings.mode;
  let eloSetting = settings.elo;
  let brilliantSetting = settings.brilliant;
  let hintsSetting = settings.maxHints;
  function applySettings(next) {
    const was = settings.enabled;
    const wasAuto = settings.autoMove;
    Object.assign(settings, DEFAULTS, next);
    if (settings.enabled && !was) { lastFen = null; pendingFen = null; }
    if (settings.mode !== mode || settings.elo !== eloSetting ||
        settings.brilliant !== brilliantSetting || settings.maxHints !== hintsSetting) {
      mode = settings.mode;
      eloSetting = settings.elo;
      brilliantSetting = settings.brilliant;
      hintsSetting = settings.maxHints;
      lastFen = null;
      pendingFen = null;
    }
    if (!settings.enabled || !settings.autoMove) clearTimeout(autoTimer);
    if (!settings.enabled) {
      lines = [];
      resetGameState(false);
      try { chrome.storage?.local?.remove('xcLive'); } catch { /* orphaned */ }
    }
    draw();
    if (settings.enabled && settings.autoMove && !wasAuto) scheduleAutoMove();
  }

  // Clear cached FEN when starting or rematching a game so move 1 auto-plays.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest?.('button, a');
    if (btn && /\b(play|start|new game|rematch|main lagi|baru|tanding ulang)\b/i.test(btn.textContent || '')) {
      resetGameState(true);
    }
  }, true);

  chrome.storage.local.get(DEFAULTS, applySettings);
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    const patch = {};
    for (const k of Object.keys(DEFAULTS)) if (changes[k]) patch[k] = changes[k].newValue;
    if (Object.keys(patch).length) applySettings({ ...settings, ...patch });
  });

  // Alt+X toggles hints, Alt+A toggles auto-move; popup follows through storage.
  document.addEventListener('keydown', (e) => {
    if (!e.altKey) return;
    const k = e.key.toLowerCase();
    if (k === 'x') {
      e.preventDefault();
      chrome.storage.local.set({ enabled: !settings.enabled });
    } else if (k === 'a') {
      e.preventDefault();
      chrome.storage.local.set({ autoMove: !settings.autoMove });
    }
  }, true);

  window.addEventListener('pagehide', () => {
    try { chrome.storage?.local?.remove('xcLive'); } catch { /* orphaned */ }
  });

  initEngine();
})();
