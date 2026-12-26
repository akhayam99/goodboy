const NOTE = 'Open source agentic development environment';
const SHORT_NOTE = 'Open source agentic<br>development environment';
const THREE_LINES = 'Run your<br>coding agents<br>as one team';
const TWO_LINES = 'Run your coding<br>agents as one team';

const CARD = {
  sky: { file: 'sky-card', y: 100, shade: 90 },
  hasWordmark: true,
  headline: THREE_LINES,
  note: SHORT_NOTE,
};

const COVER = { hasWordmark: false, headline: TWO_LINES, note: NOTE };

const TALL = {
  sky: { file: 'sky-tall', y: 18, shade: 180 },
  hasWordmark: true,
  headline: TWO_LINES,
  note: NOTE,
};

export const LAYOUTS = {
  'og-image': {
    ...CARD,
    words: { left: 58, top: 70 },
    text: 66,
    window: { left: 512, top: 38, width: 644 },
  },
  'GitHub social preview': {
    ...CARD,
    words: { left: 62, top: 72 },
    text: 68,
    window: { left: 562, top: 36, width: 662 },
  },
  'X header': {
    ...COVER,
    sky: { file: 'sky-card', y: 88, shade: 90 },
    words: { left: 92, top: 96 },
    text: 62,
    window: { left: 800, top: 66, width: 640 },
  },
  'X post': {
    ...CARD,
    words: { left: 82, top: 116 },
    text: 90,
    window: { left: 690, top: 86, width: 846 },
  },
  'LinkedIn company cover': {
    ...COVER,
    sky: { file: 'sky-card', y: 74, shade: 90 },
    words: { left: 230, top: 38 },
    text: 36,
    window: { left: 664, top: 26, width: 420 },
  },
  'LinkedIn profile background': {
    ...COVER,
    sky: { file: 'sky-card', y: 84, shade: 90 },
    words: { left: 470, top: 70 },
    text: 52,
    window: { left: 1006, top: 52, width: 530 },
  },
  'LinkedIn post': {
    ...TALL,
    words: { left: 64, top: 68 },
    text: 106,
    window: { left: 64, top: 592, width: 952 },
  },
  Story: {
    ...TALL,
    words: { left: 64, top: 270 },
    text: 108,
    window: { left: 64, top: 824, width: 952 },
  },
  'Product Hunt gallery': {
    ...CARD,
    words: { left: 64, top: 116 },
    text: 70,
    window: { left: 552, top: 90, width: 674 },
  },
};
