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
    words: { left: 58, top: 56 },
    text: 66,
    logos: { left: 520, top: 69, width: 622 },
    window: { left: 520, top: 124, width: 962 },
  },
  'GitHub social preview': {
    ...CARD,
    sky: { file: 'sky-card', y: 40, shade: 90 },
    words: { left: 64, top: 104 },
    text: 63,
    logos: { left: 580, top: 116, width: 636 },
    window: { left: 580, top: 162, width: 820 },
  },
  'X header': {
    ...COVER,
    sky: { file: 'sky-card', y: 78, shade: 90 },
    words: { left: 92, top: 122 },
    text: 66,
    logos: { left: 740, top: 66, width: 668 },
    window: { left: 740, top: 120, width: 900 },
  },
  'X post': {
    ...CARD,
    words: { left: 82, top: 92 },
    text: 90,
    logos: { left: 694, top: 110, width: 824 },
    window: { left: 694, top: 184, width: 1282 },
  },
  'LinkedIn company cover': {
    ...COVER,
    sky: { file: 'sky-card', y: 74, shade: 90 },
    words: { left: 318, top: 38 },
    text: 36,
    logos: { left: 676, top: 24, width: 412 },
    window: { left: 676, top: 58, width: 714 },
  },
  'LinkedIn profile background': {
    ...COVER,
    sky: { file: 'sky-card', y: 84, shade: 90 },
    words: { left: 470, top: 70 },
    text: 52,
    logos: { left: 1000, top: 42, width: 530 },
    window: { left: 1000, top: 82, width: 836 },
  },
  'LinkedIn post': {
    ...TALL,
    words: { left: 64, top: 56 },
    text: 99,
    logos: { left: 64, top: 544, width: 952 },
    window: { left: 64, top: 606, width: 1440 },
  },
  Story: {
    ...TALL,
    words: { left: 64, top: 250 },
    text: 104,
    logos: { left: 64, top: 764, width: 952 },
    window: { left: 64, top: 838, width: 1438 },
  },
  'Product Hunt gallery': {
    ...CARD,
    words: { left: 64, top: 92 },
    text: 70,
    logos: { left: 556, top: 106, width: 650 },
    window: { left: 556, top: 166, width: 1010 },
  },
};
