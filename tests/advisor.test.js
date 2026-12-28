const assert = require('assert');
const fs = require('fs');
const vm = require('vm');

const path = require('path');

require('../src/config.js');
require('../src/openings.js');

const fakeBoard = { dataset: { xcPlayAs: 'w' }, classList: { contains: () => false }, querySelectorAll: () => [], getBoundingClientRect: () => ({ left: 0, top: 0, width: 400, height: 400 }), style: {} };
const sandbox = {
  XEZ_DEFAULTS: globalThis.XEZ_DEFAULTS,
  XEZ_ECO: globalThis.XEZ_ECO,
  XEZ_BOOK: globalThis.XEZ_BOOK,
  document: { querySelector: () => fakeBoard, querySelectorAll: () => [], addEventListener: () => {} },
  window: { addEventListener: () => {}, dispatchEvent: () => {} },
  location: { pathname: '/play/computer' },
  ResizeObserver: class { observe() {} },
  chrome: { runtime: { getURL: () => { throw new Error('skip'); } }, storage: { local: { get: () => {}, set: () => {}, remove: () => {} }, onChanged: { addListener: () => {} } } },
  setInterval: () => 0,
  setTimeout: () => 0,
  clearTimeout: () => {}
};

const src = fs.readFileSync(path.join(__dirname, '../src/advisor.js'), 'utf8').replace(/\r?\n  initEngine\(\);/, '\n  return { winPercent, evalLabel, checkBlunder, isSacrifice, rankLines, hintCount, pickBookMove, pickHumanMove, detectTactic, extractPvItems, setState: (f, ls, s) => { lastFen = f; lines = ls; if (s) Object.assign(settings, s); } };');
const T = vm.runInNewContext(src, sandbox);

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

// 3. Blunder alert on >=18% win drop, silent on /analysis
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'cp', value: 100, uci: 'e2e4', wdl: [750, 200, 50] }]);
assert.strictEqual(T.checkBlunder(), '');
T.setState('rnbqkbnr/pppppppp/8/8/4P3/8/PPPP1PPP/RNBQKBNR b KQkq - 0 1', [{ type: 'cp', value: 200, uci: 'e7e5', wdl: [700, 200, 100] }]);
assert.ok(T.checkBlunder().startsWith('Kesalahan'));

sandbox.location.pathname = '/analysis';
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'cp', value: 400, uci: 'e2e4' }]);
assert.strictEqual(T.checkBlunder(), '');

// 4. Auto arrow count caps at 1-4
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'mate', value: 1, uci: 'e2e4' }], { maxHints: 5 });
assert.strictEqual(T.hintCount(), 4);
T.setState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1', [{ type: 'mate', value: 1, uci: 'e2e4' }], { maxHints: 2 });
assert.strictEqual(T.hintCount(), 2);

// 5. Expanded ECO database & 12-ply weighted opening book + tactics + human move choice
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
const pvCastle = T.extractPvItems('4k3/8/8/8/8/8/8/4K2R w K - 0 1', ['e1g1', 'e8d8', 'f1e1']);
assert.strictEqual(JSON.stringify(pvCastle), JSON.stringify([{ p: '', m: 'O-O' }, { p: 'k', m: 'd8' }, { p: 'R', m: 'e1' }]));
const pvCheck = T.extractPvItems('4k3/8/8/8/2B5/8/8/4K3 w - - 0 1', ['c4f7']);
assert.strictEqual(JSON.stringify(pvCheck), JSON.stringify([{ p: 'B', m: 'f7+' }]));
assert.strictEqual(T.pickHumanMove([{ type: 'cp', value: 250, uci: 'e2e4' }, { type: 'cp', value: 10, uci: 'd2d4' }], '4k3/8/8/8/8/8/4P3/4K3 w - - 0 1'), 'e2e4');
console.log('ALL_TESTS_PASSED');
