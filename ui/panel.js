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
      accuracy: 'Akurasi', tactic: { fork: 'Garpu', pin: 'Paku', skewer: 'Tusuk Sate' },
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
      accuracy: 'Accuracy', tactic: { fork: 'Fork', pin: 'Pin', skewer: 'Skewer' },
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

  function describeEval(live) {
    const L = t();
    const p = live.pct ?? 50;
    const side = p >= 50 ? L.white : L.black;
    if (live.mate) return `${side} ${L.mate} (${live.eval})`;
    if (p >= 80 || p <= 20) return `${side} ${L.winning} (${live.eval})`;
    if (p >= 56 || p <= 44) return `${side} ${L.advantage} (${live.eval})`;
    return `${L.equal} (${live.eval})`;
  }

  const BOARD_RE = /^https:\/\/www\.chess\.com\/(game\/|play\/(computer|online|arena)|analysis|game-review|puzzles)/;
  let onBoardTab = true;

  function renderLive(live) {
    lastLive = live;
    const L = t();
    const show = !!(onBoardTab && state.enabled && live && live.eval);
    $('liveBox').hidden = !show;
    if (!show) return;
    $('liveEval').textContent = describeEval(live);
    const p = live.pct ?? 50;
    $('evalIcon').setAttribute('class', `chess-ico ${p >= 56 ? 'w' : p <= 44 ? 'b' : ''}`);
    const rightEl = $('liveEco');
    const isBril = !live.opening && !!live.brilliant;
    const isTactic = !live.opening && !isBril && !!(live.tactic && L.tactic[live.tactic]);
    rightEl.className = `live-eco${isBril ? ' bril' : isTactic ? ' tactic' : ''}`;
    const tTag = isTactic ? `${L.tactic[live.tactic]} · ` : '';
    rightEl.textContent = live.opening || (live.best ? `${live.brilliant ? '!! ' : tTag || L.bestPrefix}${live.best}` : '');
    const wdl = live.wdl;
    $('wdlW').style.width = wdl ? `${wdl[0]}%` : '0%';
    $('wdlD').style.width = wdl ? `${wdl[1]}%` : '0%';
    $('wdlL').style.width = wdl ? `${wdl[2]}%` : '0%';
    const acc = live.accuracy != null ? `${L.accuracy} ${live.accuracy}%  ·  ` : '';
    $('wdlNums').textContent = wdl ? `${acc}${L.white} ${wdl[0]}%  ·  ${L.draw} ${wdl[1]}%  ·  ${L.black} ${wdl[2]}%` : '';
    $('livePv').textContent = live.pv || '';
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
