globalThis.XEZ_DEFAULTS = {
  enabled: true,
  autoMove: false,
  autoDelay: 'natural', // 'fast' (300-900ms) | 'natural' (800-2600ms)
  ponder: true,
  blunderAlert: true,
  brilliant: true,
  highlightSq: true,
  showThreat: true,
  showPercent: true,
  knightL: true,
  openingBook: true,
  arrowStyle: '1', // '1'..'10'
  arrowColor: '#ff6b3d',
  maxHints: 5,
  mode: 'balanced',
  elo: 'max', // '1500' | '2000' | '2500' | 'max'
  lang: (typeof navigator !== 'undefined' && /^id/i.test(navigator.language || '')) ? 'id' : 'en'
};
