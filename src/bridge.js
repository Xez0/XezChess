// Runs in the page's MAIN world so it can read game FEN, playingAs, and perform human-like mouse moves.
(() => {
  'use strict';

  // Random event/attribute prefix shared with content.js via documentElement dataset.
  // Resolved lazily so injection order between isolated and MAIN worlds cannot race.
  const getEVT = () => (document.documentElement?.getAttribute('data-board-key') || 'x0').replace(/[^a-z0-9]/gi, '');
  const getFenKey = () => `${getEVT()}F`;
  const getColorKey = () => `${getEVT()}C`;

  const getBoard = () => document.querySelector('wc-chess-board') || document.querySelector('#board');
  const rand = (lo, hi) => lo + Math.random() * (hi - lo);
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const sessionClickBias = rand(0.28, 0.62); // consistent human habit per session
  let lastCursor = null;
  let moving = false;

  function isBoardOpen(board) {
    const r = board.getBoundingClientRect();
    if (!r.width || !r.height) return false;
    const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
    return !hit || board.contains(hit) || hit.contains(board);
  }

  function syncState() {
    const b = getBoard();
    const g = b?.game;
    if (!b) return;
    const pa = g?.getPlayingAs?.();
    const col = pa === 1 || pa === 'w' ? 'w' : pa === 2 || pa === 'b' ? 'b' : '';
    if (b.dataset[getColorKey()] !== col) b.dataset[getColorKey()] = col;
    const fen = g?.getFEN?.() || g?.getFen?.() || '';
    if (fen && fen.split(' ')[0].split('/').length === 8 && b.dataset[getFenKey()] !== fen) b.dataset[getFenKey()] = fen;
  }

  window.addEventListener('message', (e) => {
    if (e.source !== window) return;
    const data = e.data;
    if (data === `${getEVT()}-ping`) syncState();
    else if (data && typeof data === 'object' && data.t === `${getEVT()}-move`) handleMove(data.d);
  });

  function sqPoint(board, sq) {
    const r = board.getBoundingClientRect();
    const file = sq.charCodeAt(0) - 96;
    const rank = Number(sq[1]);
    const flip = board.classList.contains('flipped');
    const jx = (Math.random() + Math.random() - 1) * 0.24;
    const jy = (Math.random() + Math.random() - 1) * 0.24;
    return {
      x: r.left + ((flip ? 8 - file : file - 1) + 0.5 + jx) * (r.width / 8),
      y: r.top + ((flip ? rank - 1 : 8 - rank) + 0.5 + jy) * (r.height / 8)
    };
  }

  const isTouchDevice = () => navigator.maxTouchPoints > 0 && !!window.matchMedia?.('(pointer: coarse)')?.matches;

  function emit(target, pType, mType, x, y, buttons, touch = false) {
    const base = { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y, button: 0, buttons };
    target.dispatchEvent(new PointerEvent(pType, {
      ...base,
      pointerId: 1,
      pointerType: touch ? 'touch' : 'mouse',
      width: touch ? 22 : 1,
      height: touch ? 22 : 1,
      isPrimary: true,
      pressure: buttons ? (touch ? 0.65 : 0.5) : 0
    }));
    if (touch) {
      if (typeof Touch === 'function' && typeof TouchEvent === 'function') {
        const tType = pType === 'pointerdown' ? 'touchstart' : pType === 'pointermove' ? 'touchmove' : 'touchend';
        const pt = new Touch({ identifier: 1, target, clientX: x, clientY: y, pageX: x + window.scrollX, pageY: y + window.scrollY, radiusX: 11, radiusY: 11, force: buttons ? 0.65 : 0 });
        target.dispatchEvent(new TouchEvent(tType, { bubbles: true, cancelable: true, view: window, touches: tType === 'touchend' ? [] : [pt], targetTouches: tType === 'touchend' ? [] : [pt], changedTouches: [pt] }));
      }
      return;
    }
    if (mType) target.dispatchEvent(new MouseEvent(mType, base));
  }

  async function moveArc(a, b, buttons, touch = false) {
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const dist = Math.hypot(dx, dy) || 1;
    const bend = (Math.random() < 0.5 ? -1 : 1) * Math.min(24, dist * rand(0.06, 0.16));
    const ctrl = { x: (a.x + b.x) / 2 - (dy / dist) * bend, y: (a.y + b.y) / 2 + (dx / dist) * bend };
    const steps = Math.max(6, Math.min(13, Math.round(dist / 28)));
    const overshoot = dist > 140 && Math.random() < 0.25 ? rand(3, 5.5) : 0;
    const stepDelay = dist < 100 ? [8, 15] : [13, 22];
    for (let i = 1; i <= steps; i++) {
      const u = i / steps;
      const t = u * u * (3 - 2 * u); // smooth ease-in-out
      const omt = 1 - t;
      const jit = i < steps ? (0.6 + Math.sin(u * Math.PI) * 0.9) : 0;
      let x = omt * omt * a.x + 2 * omt * t * ctrl.x + t * t * b.x + rand(-jit, jit);
      let y = omt * omt * a.y + 2 * omt * t * ctrl.y + t * t * b.y + rand(-jit, jit);
      if (overshoot && i === steps - 1) {
        x += (dx / dist) * overshoot;
        y += (dy / dist) * overshoot;
      }
      emit(document, 'pointermove', 'mousemove', x, y, buttons, touch);
      // Fitts's Law pacing: slower near start & target, faster in mid-flight
      const pace = 1.25 - 0.5 * Math.sin(u * Math.PI);
      await sleep(rand(stepDelay[0], stepDelay[1]) * pace);
    }
  }

  async function clickSq(board, pt, touch = false) {
    const el = document.elementFromPoint(pt.x, pt.y) || board;
    emit(el, 'pointerdown', 'mousedown', pt.x, pt.y, 1, touch);
    await sleep(rand(35, 80));
    const upEl = document.elementFromPoint(pt.x, pt.y) || el;
    emit(upEl, 'pointerup', 'mouseup', pt.x, pt.y, 0, touch);
    upEl.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window, clientX: pt.x, clientY: pt.y, button: 0 }));
  }

  async function humanPointerMove(board, detail, isFresh) {
    const touch = isTouchDevice();
    const a = sqPoint(board, detail.from);
    const b = sqPoint(board, detail.to);
    if (!touch && detail.hesitate && detail.hesitate !== detail.from) {
      const h = sqPoint(board, detail.hesitate);
      if (lastCursor && Math.hypot(h.x - lastCursor.x, h.y - lastCursor.y) > 18) {
        await moveArc(lastCursor, h, 0, false);
      }
      await sleep(rand(110, 230));
      lastCursor = h;
      if (!isFresh()) return false;
    }
    if (!touch && lastCursor && Math.hypot(a.x - lastCursor.x, a.y - lastCursor.y) > 18) {
      await moveArc(lastCursor, a, 0, false);
      await sleep(rand(28, 72));
    }
    if (!isFresh()) return false;
    if (Math.random() < sessionClickBias) {
      await clickSq(board, a, touch);
      if (touch) {
        await sleep(rand(110, 220));
      } else {
        await sleep(rand(45, 95));
        await moveArc(a, b, 0, false);
        await sleep(rand(20, 50));
      }
      if (!isFresh()) return false;
      await clickSq(board, b, touch);
    } else {
      const t1 = document.elementFromPoint(a.x, a.y) || board;
      emit(t1, 'pointerdown', 'mousedown', a.x, a.y, 1, touch);
      await sleep(rand(40, 85));
      await moveArc(a, b, 1, touch);
      await sleep(rand(20, 50));
      const t2 = document.elementFromPoint(b.x, b.y) || board;
      emit(t2, 'pointerup', 'mouseup', b.x, b.y, 0, touch);
    }
    lastCursor = b;
    if (!touch && !detail.promotion && Math.random() < 0.08) {
      const r = board.getBoundingClientRect();
      const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
      const drift = {
        x: clamp(b.x + rand(-28, 28), r.left + 10, r.right - 10),
        y: clamp(b.y + rand(-28, 28), r.top + 10, r.bottom - 10)
      };
      await sleep(rand(30, 70));
      await moveArc(b, drift, 0, false);
      lastCursor = drift;
    }
    return true;
  }

  async function pickPromotion(board, promo, touch) {
    const win = board.querySelector('.promotion-window') || document.querySelector('.promotion-window');
    if (!win) return;
    const col = board.dataset[getColorKey()] === 'b' ? 'b' : 'w';
    const pieceEl = win.querySelector(`.promotion-piece.${col}${promo}, [data-piece="${col}${promo}"], .${col}${promo}`);
    if (!pieceEl) return;
    const pr = pieceEl.getBoundingClientRect();
    if (!pr.width || !pr.height) return;
    await clickSq(board, { x: pr.left + pr.width * rand(0.35, 0.65), y: pr.top + pr.height * rand(0.35, 0.65) }, touch);
  }

  async function handleMove(detail) {
    if (moving || !detail) return;
    const board = getBoard();
    const game = board?.game;
    let ok = false;
    let stale = false;
    const fenMatch = (cur) => !detail.fen || !cur || cur.split(' ')[0] === detail.fen.split(' ')[0];
    if (game && typeof game.move === 'function' && isBoardOpen(board)) {
      const before = game.getFEN?.();
      if (!fenMatch(before)) {
        stale = true;
      } else {
        moving = true;
        try {
          const ran = await humanPointerMove(board, detail, () => fenMatch(game.getFEN?.()));
          if (!ran) {
            stale = true;
          } else {
            await sleep(detail.promotion ? rand(85, 160) : 55);
            if (detail.promotion && game.getFEN?.() === before) {
              await pickPromotion(board, detail.promotion, isTouchDevice());
              await sleep(50);
            }
            ok = game.getFEN?.() !== before;
            if (!ok && fenMatch(game.getFEN?.()) && (detail.promotion || isBoardOpen(board))) {
              const res = game.move({ from: detail.from, to: detail.to, ...(detail.promotion ? { promotion: detail.promotion } : {}), animate: true });
              ok = Boolean(res) && game.getFEN?.() !== before;
            }
          }
        } catch { /* ignore illegal or stale move */ } finally {
          moving = false;
        }
      }
    }
    syncState();
    window.postMessage({ t: `${getEVT()}-move-result`, d: { ok, fen: detail.fen, stale } }, '*');
  }
})();
