(() => {
  'use strict';

  const DEFAULTS = globalThis.XEZ_DEFAULTS;
  const SWITCHES = ['enabled', 'autoMove', 'ponder', 'blunderAlert', 'brilliant', 'showThreat', 'highlightSq', 'showPercent', 'knightL', 'openingBook'];
  const I18N = {
    id: {
      hintsTitle: 'Saran langkah', hintsSub: 'Panah & eval di chess.com',
      autoTitle: 'Auto jalan', autoSub: 'Jalankan langkah terbaik otomatis',
      delayTitle: 'Jeda gerak', delayFast: 'Cepat', delayNatural: 'Natural',
      eloTitle: 'Kekuatan Elo', modeTitle: 'Mode analisis',
      modeFast: 'Cepat', modeBalanced: 'Seimbang', modeDeep: 'Dalam',
      arrowTitle: 'Gaya panah', themeTitle: 'Warna panah', countTitle: 'Jumlah panah',
      copyFen: 'Salin FEN', copiedFen: 'Tersalin!',
      catAnalysis: 'Analisis', catDisplay: 'Tampilan',
      optPonder: 'Pre-analisis (Ponder)', optBlunder: 'Peringatan blunder',
      optBrilliant: 'Prioritas langkah brilliant (!!)', optThreat: 'Balasan terbaik lawan',
      optHighlight: 'Highlight kotak terbaik',
      optPercent: 'Persentase menang', optKnightL: 'Panah kuda L',
      optBook: 'Variasi opening book',
      keyHints: 'panah', keyAuto: 'auto',
      statusOff: 'Mati', statusAuto: 'Auto', statusOn: 'Aktif',
      hintsAuto: 'Auto 1–4', hintsMax: (n) => `Maks ${n} panah`,
      white: 'Putih', black: 'Hitam', draw: 'Seri',
      mate: 'skakmat', winning: 'menang', advantage: 'unggul', equal: 'Seimbang', bestPrefix: 'Saran ',
      accuracy: 'Akurasi', tactic: { fork: 'Garpu', pin: 'Paku', skewer: 'Tusuk Sate', hanging: 'Gratis', doubleCheck: 'Skak Ganda', discovered: 'Skak Terbuka' },
      modeDesc: { fast: 'Depth 14 (0.35 dtk)', balanced: 'Depth 22 (1 dtk)', deep: 'Depth 26 (2.5 dtk)' },
      eloDesc: { '1500': 'Menengah', '2000': 'Klub kuat', '2500': 'Grandmaster', max: 'Penuh (~3190)' },
      delayDesc: { fast: '0.3–0.6 dtk', natural: '0.8–1.8 dtk' },
      arrowDesc: {
        '1': 'Klasik Tajam', '2': 'Ramping Minimal', '3': 'Neon Glow', '4': 'Kapsul Bulat', '5': 'Garis Putus',
        '6': 'Hollow Futuristik', '7': 'Gradasi Ekor', '8': 'Tactical Chevron', '9': 'Laser Target', '10': 'Tapered Runcing'
      }
    },
    en: {
      hintsTitle: 'Move hints', hintsSub: 'Arrows & eval on chess.com',
      autoTitle: 'Auto move', autoSub: 'Play the best move automatically',
      delayTitle: 'Move delay', delayFast: 'Fast', delayNatural: 'Natural',
      eloTitle: 'Elo strength', modeTitle: 'Analysis mode',
      modeFast: 'Fast', modeBalanced: 'Balanced', modeDeep: 'Deep',
      arrowTitle: 'Arrow style', themeTitle: 'Arrow color', countTitle: 'Arrow count',
      copyFen: 'Copy FEN', copiedFen: 'Copied!',
      catAnalysis: 'Analysis', catDisplay: 'Display',
      optPonder: 'Pre-analysis (Ponder)', optBlunder: 'Blunder alert',
      optBrilliant: 'Prioritize brilliant moves (!!)', optThreat: 'Opponent best reply',
      optHighlight: 'Highlight best square',
      optPercent: 'Win percentage', optKnightL: 'Knight L-arrow',
      optBook: 'Opening book variety',
      keyHints: 'hints', keyAuto: 'auto',
      statusOff: 'Off', statusAuto: 'Auto', statusOn: 'On',
      hintsAuto: 'Auto 1–4', hintsMax: (n) => `Max ${n} arrows`,
      white: 'White', black: 'Black', draw: 'Draw',
      mate: 'mate', winning: 'winning', advantage: 'better', equal: 'Equal', bestPrefix: 'Best ',
      accuracy: 'Accuracy', tactic: { fork: 'Fork', pin: 'Pin', skewer: 'Skewer', hanging: 'Free piece', doubleCheck: 'Double Check', discovered: 'Discovered' },
      modeDesc: { fast: 'Depth 14 (0.35s)', balanced: 'Depth 22 (1s)', deep: 'Depth 26 (2.5s)' },
      eloDesc: { '1500': 'Intermediate', '2000': 'Club strong', '2500': 'Grandmaster', max: 'Full (~3190)' },
      delayDesc: { fast: '0.3–0.6s', natural: '0.8–1.8s' },
      arrowDesc: {
        '1': 'Sharp Classic', '2': 'Slim Minimal', '3': 'Neon Glow', '4': 'Rounded Pill', '5': 'Dashed Line',
        '6': 'Futuristic Hollow', '7': 'Faded Tail', '8': 'Tactical Chevron', '9': 'Laser Target', '10': 'Tapered Point'
      }
    }
  };
  const $ = (id) => document.getElementById(id);
  const t = () => I18N[state.lang === 'en' ? 'en' : 'id'];
  let state = { ...DEFAULTS };
  let lastLive = null;

  function render() {
    const L = t();
    document.documentElement.lang = state.lang === 'en' ? 'en' : 'id';
    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const k = el.dataset.i18n;
      if (typeof L[k] === 'string') el.textContent = L[k];
    });
    document.querySelectorAll('.list[data-sort]').forEach((list) => {
      const rows = [...list.querySelectorAll('.row')];
      rows.sort((a, b) => a.textContent.trim().localeCompare(b.textContent.trim()));
      rows.forEach((r) => list.appendChild(r));
    });
    SWITCHES.forEach((k) => { $(k).checked = state[k]; });
    document.querySelectorAll('.seg button').forEach((b) => {
      b.setAttribute('aria-pressed', String(String(state[b.dataset.k]) === b.dataset.v));
    });
    $('eloDesc').textContent = L.eloDesc[state.elo] || '';
    $('modeDesc').textContent = L.modeDesc[state.mode] || '';
    $('delayDesc').textContent = L.delayDesc[state.autoDelay] || '';
    $('arrowDesc').textContent = L.arrowDesc[String(state.arrowStyle || '1')] || '';
    const customCol = (state.arrowColor || '#ff6b3d').toLowerCase();
    $('arrowColor').value = customCol;
    $('themeDesc').textContent = customCol.toUpperCase();
    let matchedPreset = false;
    document.querySelectorAll('#colorWell button[data-color]').forEach((b) => {
      const hit = b.dataset.color.toLowerCase() === customCol;
      if (hit) matchedPreset = true;
      b.setAttribute('aria-pressed', String(hit));
    });
    $('customColorBtn').setAttribute('aria-pressed', String(!matchedPreset));
    $('delayWrap').hidden = !state.autoMove;
    $('hintsDesc').textContent = state.maxHints >= 5 ? L.hintsAuto : L.hintsMax(state.maxHints);
    $('opts').disabled = !state.enabled;
    document.body.classList.toggle('off', !state.enabled);
    document.body.classList.toggle('auto', !!(state.enabled && state.autoMove));
    $('statusText').textContent = !state.enabled ? L.statusOff : state.autoMove ? L.statusAuto : L.statusOn;
    renderLive(lastLive);
  }

  const save = (patch) => chrome.storage.local.set(patch); // onChanged re-renders

  const PIECE_SHAPES = {
    k: {
      body: 'M8.5 8.5c-2.2 0-3.8 1.5-3.8 3.5 0 2 1.5 3.6 3 4.8h8.6c1.5-1.2 3-2.8 3-4.8 0-2-1.6-3.5-3.8-3.5-1.3 0-2.4.7-3.5 1.8-1.1-1.1-2.2-1.8-3.5-1.8ZM7 18.5h10l.8 2.5H6.2L7 18.5Z',
      line: 'M12 2.2v4.3M10 4h4'
    },
    q: {
      body: 'M4.5 7.5a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm4.2-2a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm3.3-.8a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm3.3.8a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5Zm4.2 2a1.25 1.25 0 1 1 0-2.5 1.25 1.25 0 0 1 0 2.5ZM5 8.5l2.4 8.2h9.2L19 8.5l-3.7 3.2L12 6.8l-3.3 4.9L5 8.5ZM6.6 18.5h10.8l.7 2.5H5.9l.7-2.5Z'
    },
    r: {
      body: 'M6.2 4h2.6v2.2h1.9V4h2.6v2.2h1.9V4h2.6v4.3l-1.7 1.5v6.9l1.6 1.8v2.3H6.3v-2.3l1.6-1.8V9.8L6.2 8.3V4Z'
    },
    b: {
      body: 'M12 2.6a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3Zm-3.9 9.9c0-3 1.7-5.5 3.9-6.4 2.2.9 3.9 3.4 3.9 6.4 0 1.8-.9 3.2-1.8 4.2H9.9c-.9-1-1.8-2.4-1.8-4.2ZM7 18.5h10l.8 2.5H6.2l.8-2.5Z',
      cut: 'M10.4 10.6l3.2 3.2'
    },
    n: {
      body: 'M7 20.5h10.6l-.8-2.8c-1.4-2.8.8-5.4 1-8.2.2-2.6-1.8-5-4.8-5.5l-.7 1.8-4.7 3.3 1.1 2 3.1-1.1c-.4 1.7-2.6 2.8-3.5 5.4l1.2 2.3H7v2.8Z'
    }
  };
  const pieceSvg = (code) => {
    if (!code) return '';
    const sh = PIECE_SHAPES[code.toLowerCase()];
    if (!sh) return '';
    const cls = code === code.toUpperCase() ? 'fig-w' : 'fig-b';
    const extra = `${sh.line ? `<path class="fig-line" d="${sh.line}"/>` : ''}${sh.cut ? `<path class="fig-cut" d="${sh.cut}"/>` : ''}`;
    return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true"><path class="fig-body" d="${sh.body}"/>${extra}</svg>`;
  };

  function sideSummary(live) {
    const L = t();
    const p = live.pct ?? 50;
    const side = p >= 50 ? L.white : L.black;
    if (live.mate) return `${side} ${L.mate}`;
    if (p >= 80 || p <= 20) return `${side} ${L.winning}`;
    if (p >= 56 || p <= 44) return `${side} ${L.advantage}`;
    return L.equal;
  }

  const BOARD_RE = /^https:\/\/www\.chess\.com\/(game\/|play\/(computer|online|arena)|analysis|game-review|puzzles)/;
  let onBoardTab = true;

  function renderLive(live) {
    lastLive = live;
    const L = t();
    const show = !!(onBoardTab && state.enabled && live && live.eval);
    $('liveBox').hidden = !show;
    if (!show) return;
    const p = live.pct ?? 50;
    $('liveBox').className = `panel live${p >= 56 ? ' win-w' : p <= 44 ? ' win-b' : ''}`;
    $('liveScore').textContent = live.eval;
    $('liveSideText').textContent = sideSummary(live);
    const accText = live.accuracy != null ? `${L.accuracy} ${live.accuracy}%` : '';
    $('liveSub').textContent = [live.opening, accText].filter(Boolean).join(' · ');

    const pill = $('liveMovePill');
    const isBril = !!live.brilliant;
    const isTactic = !isBril && !!(live.tactic && L.tactic[live.tactic]);
    pill.className = `live-move-pill${isBril ? ' bril' : isTactic ? ' tactic' : ''}`;
    $('bestPieceIco').innerHTML = pieceSvg(live.bestPiece);
    const prefix = isBril ? '!! ' : isTactic ? `${L.tactic[live.tactic]} · ` : '';
    $('liveBestText').textContent = live.best ? `${prefix}${live.best}` : '';
    pill.hidden = !live.best;

    const wdl = live.wdl;
    $('wdlW').style.width = wdl ? `${wdl[0]}%` : '0%';
    $('wdlD').style.width = wdl ? `${wdl[1]}%` : '0%';
    $('wdlL').style.width = wdl ? `${wdl[2]}%` : '0%';
    $('wdlNums').innerHTML = wdl
      ? `<span class="wdl-stat"><i style="background:#34d399"></i>${L.white} ${wdl[0]}%</span>` +
        `<span class="wdl-stat"><i style="background:#71717a"></i>${L.draw} ${wdl[1]}%</span>` +
        `<span class="wdl-stat"><i style="background:#f87171"></i>${L.black} ${wdl[2]}%</span>`
      : '';

    const items = Array.isArray(live.pvItems) ? live.pvItems : [];
    $('livePv').innerHTML = items
      .map((it) => `<span class="pv-chip">${pieceSvg(it.p)}<span>${it.m}</span></span>`)
      .join('');
    $('copyFen').hidden = !live.fen;
  }

  const loadState = () => {
    chrome.storage.local.get({ ...DEFAULTS, xcLive: null }, (stored) => {
      state = { ...DEFAULTS, ...stored };
      lastLive = stored.xcLive;
      render();
    });
  };
  if (chrome.tabs?.query) {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      onBoardTab = BOARD_RE.test(tabs?.[0]?.url || '');
      loadState();
    });
  } else {
    loadState();
  }
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const k of Object.keys(DEFAULTS)) if (changes[k]) state[k] = changes[k].newValue;
    if (changes.xcLive) lastLive = changes.xcLive.newValue;
    render();
  });

  SWITCHES.forEach((k) => $(k).addEventListener('change', (e) => save({ [k]: e.target.checked })));
  document.querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) save({ [b.dataset.k]: b.dataset.k === 'maxHints' ? Number(b.dataset.v) : b.dataset.v });
  }));
  $('colorWell').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-color]');
    if (b) save({ arrowColor: b.dataset.color });
  });
  let colorTimer = null;
  $('arrowColor').addEventListener('input', (e) => {
    const val = e.target.value;
    $('themeDesc').textContent = val.toUpperCase();
    clearTimeout(colorTimer);
    colorTimer = setTimeout(() => save({ arrowColor: val }), 60);
  });
  $('reset').addEventListener('click', () => save(DEFAULTS));
  $('copyFen').addEventListener('click', async () => {
    if (!lastLive?.fen) return;
    try {
      await navigator.clipboard.writeText(lastLive.fen);
      $('copyFen').textContent = t().copiedFen;
      setTimeout(() => { $('copyFen').textContent = t().copyFen; }, 1200);
    } catch { /* clipboard denied */ }
  });
})();
