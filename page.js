// Runs in the page's MAIN world so it can read game FEN, playingAs, and call move().
(() => {
  'use strict';

  const getBoard = () => document.querySelector('wc-chess-board') || document.querySelector('#board');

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
    if (b.dataset.xcPlayAs !== col) b.dataset.xcPlayAs = col;
    const fen = g?.getFEN?.() || g?.getFen?.() || '';
    if (fen && fen.split(' ')[0].split('/').length === 8 && b.dataset.xcFen !== fen) b.dataset.xcFen = fen;
  }

  window.addEventListener('xezchess-ping', syncState);

  function sqPoint(board, sq) {
    const r = board.getBoundingClientRect();
    const file = sq.charCodeAt(0) - 96;
    const rank = Number(sq[1]);
    const flip = board.classList.contains('flipped');
    const jx = (Math.random() - 0.5) * 0.28;
    const jy = (Math.random() - 0.5) * 0.28;
    return {
      x: r.left + ((flip ? 8 - file : file - 1) + 0.5 + jx) * (r.width / 8),
      y: r.top + ((flip ? rank - 1 : 8 - rank) + 0.5 + jy) * (r.height / 8)
    };
  }

  function dragSq(board, from, to) {
    const a = sqPoint(board, from);
    const b = sqPoint(board, to);
    const t1 = document.elementFromPoint(a.x, a.y) || board;
    t1.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, view: window, clientX: a.x, clientY: a.y, button: 0, buttons: 1, pointerId: 1, isPrimary: true }));
    document.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, cancelable: true, view: window, clientX: b.x, clientY: b.y, button: 0, buttons: 1, pointerId: 1, isPrimary: true }));
    const t2 = document.elementFromPoint(b.x, b.y) || board;
    t2.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, view: window, clientX: b.x, clientY: b.y, button: 0, buttons: 0, pointerId: 1, isPrimary: true }));
  }

  window.addEventListener('xezchess-move', (e) => {
    const board = getBoard();
    const game = board?.game;
    let ok = false;
    if (game && typeof game.move === 'function' && e.detail && isBoardOpen(board)) {
      const before = game.getFEN?.();
      try {
        const res = game.move({ ...e.detail, animate: true, userGenerated: true });
        ok = Boolean(res) && game.getFEN?.() !== before;
      } catch { /* ignore illegal or stale move */ }
      if (!ok) {
        dragSq(board, e.detail.from, e.detail.to);
        ok = game.getFEN?.() !== before;
      }
    }
    syncState();
    window.dispatchEvent(new CustomEvent('xezchess-move-result', { detail: { ok, fen: e.detail?.fen } }));
  });
})();
