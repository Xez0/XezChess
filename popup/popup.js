(() => {
  'use strict';

  const DEFAULTS = globalThis.XEZ_DEFAULTS;
  const SWITCHES = ['enabled', 'autoMove', 'ponder', 'blunderAlert', 'brilliant', 'showThreat', 'highlightSq', 'showEval', 'showPercent', 'knightL'];
  const MODE_DESC = {
    fast: 'Depth 14 (0.35 dtk)',
    balanced: 'Depth 22 (1 dtk)',
    deep: 'Depth 26 (2.5 dtk)'
  };
  const ELO_DESC = {
    '1500': 'Menengah',
    '2000': 'Klub kuat',
    '2500': 'Grandmaster',
    max: 'Penuh (~3190)'
  };
  const DELAY_DESC = {
    fast: '0.3–0.6 dtk',
    natural: '0.8–1.8 dtk'
  };
  const ARROW_DESC = {
    '1': 'Klasik Tajam',
    '2': 'Ramping Minimal',
    '3': 'Neon Glow',
    '4': 'Kapsul Bulat',
    '5': 'Garis Putus',
    '6': 'Hollow Futuristik',
    '7': 'Gradasi Ekor',
    '8': 'Tactical Chevron',
    '9': 'Laser Target',
    '10': 'Tapered Runcing'
  };
  const $ = (id) => document.getElementById(id);
  let state = { ...DEFAULTS };

  function render() {
    SWITCHES.forEach((k) => { $(k).checked = state[k]; });
    document.querySelectorAll('.seg button').forEach((b) => {
      b.setAttribute('aria-pressed', String(String(state[b.dataset.k]) === b.dataset.v));
    });
    $('eloDesc').textContent = ELO_DESC[state.elo] || '';
    $('modeDesc').textContent = MODE_DESC[state.mode] || '';
    $('delayDesc').textContent = DELAY_DESC[state.autoDelay] || '';
    $('arrowDesc').textContent = ARROW_DESC[String(state.arrowStyle || '1')] || '';
    $('delayWrap').hidden = !state.autoMove;
    $('hintsDesc').textContent = state.maxHints >= 5 ? 'Auto 1–5' : `Maks ${state.maxHints} panah`;
    $('opts').disabled = !state.enabled;
    document.body.classList.toggle('off', !state.enabled);
    document.body.classList.toggle('auto', !!(state.enabled && state.autoMove));
    $('statusText').textContent = !state.enabled ? 'Mati' : state.autoMove ? 'Auto' : 'Aktif';
  }

  const save = (patch) => chrome.storage.local.set(patch); // onChanged re-renders

  function describeEval(live) {
    const p = live.pct ?? 50;
    if (live.mate) return `${p >= 50 ? 'Putih' : 'Hitam'} skakmat (${live.eval})`;
    if (p >= 80) return `Putih menang (${live.eval})`;
    if (p <= 20) return `Hitam menang (${live.eval})`;
    if (p >= 56) return `Putih unggul (${live.eval})`;
    if (p <= 44) return `Hitam unggul (${live.eval})`;
    return `Seimbang (${live.eval})`;
  }

  function renderLive(live) {
    const show = !!(state.enabled && live && live.eval);
    $('liveBox').hidden = !show;
    if (!show) return;
    $('liveEval').textContent = describeEval(live);
    const rightEl = $('liveEco');
    const isBril = !live.opening && !!live.brilliant;
    rightEl.className = `live-eco ${isBril ? 'bril' : ''}`;
    rightEl.textContent = live.opening || (live.best ? `${live.brilliant ? '!! ' : 'Saran '}${live.best}` : '');
    const wdl = live.wdl;
    $('wdlW').style.width = wdl ? `${wdl[0]}%` : '0%';
    $('wdlD').style.width = wdl ? `${wdl[1]}%` : '0%';
    $('wdlL').style.width = wdl ? `${wdl[2]}%` : '0%';
    $('wdlNums').textContent = wdl ? `Putih ${wdl[0]}%  ·  Seri ${wdl[1]}%  ·  Hitam ${wdl[2]}%` : '';
  }

  chrome.storage.local.get({ ...DEFAULTS, xcLive: null }, (stored) => {
    state = { ...DEFAULTS, ...stored };
    render();
    renderLive(stored.xcLive);
  });
  chrome.storage.onChanged.addListener((changes, area) => {
    if (area !== 'local') return;
    for (const k of Object.keys(DEFAULTS)) if (changes[k]) state[k] = changes[k].newValue;
    render();
    if (changes.xcLive) renderLive(changes.xcLive.newValue);
  });

  SWITCHES.forEach((k) => $(k).addEventListener('change', (e) => save({ [k]: e.target.checked })));
  document.querySelectorAll('.seg').forEach((seg) => seg.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) save({ [b.dataset.k]: b.dataset.k === 'maxHints' ? Number(b.dataset.v) : b.dataset.v });
  }));
  $('reset').addEventListener('click', () => save(DEFAULTS));
})();
