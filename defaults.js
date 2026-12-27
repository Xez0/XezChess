globalThis.XEZ_DEFAULTS = {
  enabled: true,
  autoMove: false,
  autoDelay: 'natural', // 'fast' (300-600ms) | 'natural' (800-1800ms)
  ponder: true,
  blunderAlert: true,
  brilliant: true,
  highlightSq: true,
  showThreat: true,
  showEval: true,
  showPercent: true,
  knightL: true,
  openingBook: true,
  tablebase: true,
  arrowStyle: '1', // '1'..'10'
  maxHints: 5,
  mode: 'balanced',
  elo: 'max', // '1500' | '2000' | '2500' | 'max'
  lang: (typeof navigator !== 'undefined' && /^id/i.test(navigator.language || '')) ? 'id' : 'en'
};
