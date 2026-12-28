const assert = require('assert');
const fs = require('fs');
const vm = require('vm');
const path = require('path');

require('../src/config.js');
require('../src/openings.js');

const attrs = {};
const msgHandlers = [];
let scheduledTimers = 0;
const fakeBoard = {
  dataset: {},
  classList: { contains: () => false },
  querySelectorAll: () => [],
  getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
  style: {}
};
const sandbox = {
  XEZ_DEFAULTS: globalThis.XEZ_DEFAULTS,
  XEZ_ECO: globalThis.XEZ_ECO,
  XEZ_BOOK: globalThis.XEZ_BOOK,
  document: {
    documentElement: { setAttribute: (k, v) => { attrs[k] = v; }, getAttribute: (k) => attrs[k] },
    querySelector: () => fakeBoard,
    querySelectorAll: () => [],
    addEventListener: () => {}
  },
  window: null,
  location: { pathname: '/play/computer', href: 'https://www.chess.com/play/computer' },
  ResizeObserver: class { observe() {} },
  chrome: {
    runtime: { getURL: () => { throw new Error('skip'); } },
    storage: { local: { get: () => {}, set: () => {}, remove: () => {} }, onChanged: { addListener: () => {} } }
  },
  setInterval: () => 0,
  setTimeout: () => ++scheduledTimers,
  clearTimeout: () => {}
};
sandbox.window = {
  addEventListener: (ev, fn) => { if (ev === 'message') msgHandlers.push(fn); },
  dispatchEvent: () => {},
  postMessage: () => {}
};

const src = fs.readFileSync(path.join(__dirname, '../src/advisor.js'), 'utf8').replace(
  /\r?\n  initEngine\(\);/,
  '\n  return { winPercent, evalLabel, checkBlunder, isSacrifice, rankLines, hintCount, pickBookMove, pickHumanMove, detectTactic, extractPvItems, isMyTurn, evtPrefix, DATA_COLOR, setState: (f, ls, s) => { lastFen = f; lines = ls; moveRetries = 0; if (s) Object.assign(settings, s); } };'
);
const T = vm.runInNewContext(src, sandbox);
fakeBoard.dataset[T.DATA_COLOR] = 'w';

// 1. winPercent keeps non-mate moves distinct (<100%)
assert.strictEqual(T.winPercent({ type: 'cp', value: 300, wdl: [998, 2, 0] }), 75);
assert.strictEqual(T.winPercent({ type: 'mate', value: 2 }), 100);
assert.strictEqual(T.winPercent({ type: 'mate', value: -2 }), 0);
assert.strictEqual(T.evalLabel('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', { type: 'cp', value: -25 }), '+0.25');

// 2. Brilliant sacrifice detection
const sacFen = 'r1bqkbnr/pppp1ppp/2n5/4p3/2B1P3/5N2/PPPP1PPP/RNBQK2R w KQkq - 2 4';
assert.strictEqual(T.isSacrifice(sacFen, 'c4f7'), true);
assert.strictEqual(T.isSacrifice(sacFen, 'b1c3'), false);
const ranked = T.rankLines([{ type: 'cp', value: 120, uci: 'b1c3' }, { type: 'cp', value: 100, uci: 'c4f7' }], sacFen);
assert.strictEqual(ranked[0].uci, 'c4f7');
assert.strictEqual(ranked[0].brilliant, true);
const earlyOpening = sacFen.replace(/ 4$/, ' 2');
assert.strictEqual(T.rankLines([{ type: 'cp', value: 120, uci: 'b1c3' }, { type: 'cp', value: 100, uci: 'c4f7' }], earlyOpening)[0].brilliant, undefined);
assert.strictEqual(T.rankLines([{ type: 'cp', value: 500, uci: 'b1c3' }, { type: 'cp', value: 490, uci: 'c4f7' }], sacFen)[0].brilliant, undefined);

// 3. Blunder alert on >=18% win drop, silent on /analysis and /puzzles
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'cp', value: 100, uci: 'e2e4', wdl: [750, 200, 50] }]);
assert.strictEqual(T.checkBlunder(), '');
T.setState('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', [{ type: 'cp', value: 200, uci: 'e7e5', wdl: [700, 200, 100] }]);
assert.ok(T.checkBlunder().startsWith('Kesalahan'));

sandbox.location.pathname = '/analysis';
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'cp', value: 400, uci: 'e2e4' }]);
assert.strictEqual(T.checkBlunder(), '');

sandbox.location.pathname = '/puzzles/rated';
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'cp', value: 400, uci: 'e2e4' }]);
assert.strictEqual(T.checkBlunder(), '');
sandbox.location.pathname = '/play/computer';

// Dynamic DATA_COLOR respected by isMyTurn
fakeBoard.dataset[T.DATA_COLOR] = 'b';
assert.strictEqual(T.isMyTurn(fakeBoard, 'rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1'), true);
assert.strictEqual(T.isMyTurn(fakeBoard, 'rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'), false);
fakeBoard.dataset[T.DATA_COLOR] = 'w';

// 4. Auto arrow count caps at 1-4
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'mate', value: 1, uci: 'e2e4' }], { maxHints: 5 });
assert.strictEqual(T.hintCount(), 4);
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'mate', value: 1, uci: 'e2e4' }], { maxHints: 2 });
assert.strictEqual(T.hintCount(), 2);

// 5. Expanded ECO database & 12-ply weighted opening book + tactics + SAN + human move choice
assert.ok(Object.keys(globalThis.XEZ_ECO).length > 3000);
assert.ok(Object.keys(globalThis.XEZ_BOOK).length > 1500);
assert.strictEqual(globalThis.XEZ_ECO['rnbqkbnr/pp1ppppp/8/2p5/4P3/8/PPPP1PPP/RNBQKBNR'], 'B20 · Sicilian Defense');
assert.ok(T.pickBookMove('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1'));
assert.strictEqual(T.detectTactic('r3k3/8/8/3N4/8/8/8/4K3 w - - 0 1', 'd5c7'), 'fork');
assert.strictEqual(T.detectTactic('4k3/4r3/8/8/8/8/4R3/4K3 w - - 0 1', 'e2e4'), 'pin');
assert.strictEqual(T.detectTactic('4k3/8/2n5/3p4/8/8/4R3/4K3 w - - 0 1', 'e2e4'), '');
assert.strictEqual(T.detectTactic('4k3/8/8/8/4n3/8/4R3/4K3 w - - 0 1', 'e2e4'), 'hanging');
assert.strictEqual(T.detectTactic('4r1k1/8/8/4Q3/8/8/4b3/4K3 w - - 0 1', 'e5e2'), ''); // X-ray defended by e8 rook: NOT hanging
assert.strictEqual(T.detectTactic('4k3/8/8/4N3/8/8/4R3/4K3 w - - 0 1', 'e5c6'), 'discovered');
assert.strictEqual(T.detectTactic('4k3/8/4N3/8/8/8/4R3/4K3 w - - 0 1', 'e6c7'), 'doubleCheck');
assert.strictEqual(T.detectTactic('4k3/8/8/8/8/8/4Q3/4R1K1 w - - 0 1', 'e2e5'), ''); // battery check: NOT doubleCheck
assert.strictEqual(T.detectTactic('8/4P1k1/5q2/8/8/8/8/4K3 w - - 0 1', 'e7e8n'), 'fork'); // underpromotion knight fork
assert.strictEqual(T.detectTactic('8/8/8/R1Ppk3/8/8/8/4K3 w - d6 0 1', 'c5d6'), 'discovered'); // en passant discovered check
assert.strictEqual(T.detectTactic('5k2/8/8/8/8/8/8/4K2R w K - 0 1', 'e1g1'), ''); // castling check: direct rook check, NOT discovered
assert.strictEqual(T.detectTactic('4k3/4p3/8/4r3/8/8/8/R6K w - - 0 1', 'a1e1'), ''); // pawn behind rook: NOT skewer
assert.strictEqual(T.detectTactic('4k3/4r3/8/4q3/8/8/8/R6K w - - 0 1', 'a1e1'), 'skewer'); // rook behind queen: real skewer
const pvCastle = T.extractPvItems('4k3/8/8/8/8/8/8/4K2R w K - 0 1', ['e1g1', 'e8d8', 'f1e1']);
assert.strictEqual(JSON.stringify(pvCastle), JSON.stringify([{ p: '', m: 'O-O' }, { p: 'k', m: 'd8' }, { p: 'R', m: 'e1' }]));
const pvCheck = T.extractPvItems('4k3/8/8/8/2B5/8/8/4K3 w - - 0 1', ['c4f7']);
assert.strictEqual(JSON.stringify(pvCheck), JSON.stringify([{ p: 'B', m: 'f7+' }]));
const pvPinnedPeer = T.extractPvItems('4r1k1/8/8/8/8/8/4N3/1N2K3 w - - 0 1', ['b1d2']);
assert.strictEqual(JSON.stringify(pvPinnedPeer), JSON.stringify([{ p: 'N', m: 'd2' }]));
const pvThreeQueens = T.extractPvItems('6k1/8/8/Q7/8/8/8/Q3Q1K1 w - - 0 1', ['a1e5']);
assert.strictEqual(JSON.stringify(pvThreeQueens), JSON.stringify([{ p: 'Q', m: 'a1e5' }]));
assert.strictEqual(T.pickHumanMove([{ type: 'cp', value: 250, uci: 'e2e4' }, { type: 'cp', value: 10, uci: 'd2d4' }], '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'), 'e2e4');

// 6. Auto-move retry stops after 2 rejections on the same FEN and ignores stale results
const retryFen = '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1';
T.setState(retryFen, [{ type: 'cp', value: 100, uci: 'e2e4' }], { enabled: true, autoMove: true });
scheduledTimers = 0;
const sendRes = (d) => msgHandlers.forEach((fn) => fn({ source: sandbox.window, data: { t: `${T.evtPrefix}-move-result`, d } }));
sendRes({ ok: false, fen: retryFen, stale: true });
assert.strictEqual(scheduledTimers, 0);
sendRes({ ok: false, fen: retryFen });
sendRes({ ok: false, fen: retryFen });
sendRes({ ok: false, fen: retryFen });
assert.strictEqual(scheduledTimers, 2);

// 7. bridge.js aborts without clicking or calling game.move when FEN is already stale
(async () => {
  let posted = null;
  let clicks = 0;
  const bListeners = [];
  const bBoard = {
    dataset: {},
    classList: { contains: () => false },
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }),
    contains: () => true,
    game: {
      getPlayingAs: () => 1,
      getFEN: () => '4k3/8/8/8/4P3/8/8/4K3 b - - 0 1',
      move: () => { clicks++; return true; }
    }
  };
  const bCtx = {
    window: null,
    document: {
      documentElement: { getAttribute: () => 'x1' },
      querySelector: () => bBoard,
      elementFromPoint: () => ({ dispatchEvent: () => { clicks++; } }),
      dispatchEvent: () => {}
    },
    navigator: { maxTouchPoints: 0 },
    PointerEvent: class {},
    MouseEvent: class {},
    setTimeout,
    clearTimeout
  };
  bCtx.window = {
    addEventListener: (ev, fn) => { if (ev === 'message') bListeners.push(fn); },
    postMessage: (d) => { posted = d; },
    matchMedia: () => ({ matches: false })
  };
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../src/bridge.js'), 'utf8'), bCtx);
  bListeners.forEach((fn) => fn({
    source: bCtx.window,
    data: { t: 'x1-move', d: { from: 'e2', to: 'e4', fen: '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1' } }
  }));
  await new Promise((r) => setTimeout(r, 20));
  assert.strictEqual(clicks, 0);
  assert.strictEqual(posted?.t, 'x1-move-result');
  assert.strictEqual(posted?.d?.ok, false);
  assert.strictEqual(posted?.d?.stale, true);
  console.log('ALL_TESTS_PASSED');
})().catch((err) => { console.error(err); process.exit(1); });
