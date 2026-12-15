export const BACKDROP_WIDTH = 3840;
export const BACKDROP_HEIGHT = 2400;

const SITE_FIELDS = [
  'radial-gradient(ellipse 52% 46% at 14% 30%, rgba(48, 150, 160, 0.78), transparent 72%)',
  'radial-gradient(ellipse 50% 44% at 82% 18%, rgba(34, 72, 150, 0.72), transparent 72%)',
  'radial-gradient(ellipse 46% 40% at 64% 88%, rgba(30, 120, 116, 0.66), transparent 72%)',
  'radial-gradient(ellipse 40% 36% at 40% 58%, rgba(90, 170, 180, 0.2), transparent 74%)',
  'radial-gradient(ellipse 44% 40% at 8% 92%, rgba(0, 0, 0, 0.55), transparent 72%)',
  'radial-gradient(ellipse 36% 34% at 96% 60%, rgba(0, 0, 0, 0.4), transparent 72%)',
  'linear-gradient(160deg, #173239 0%, #101b1f 46%, #0b0e11 100%)',
];

const README_FIELDS = [
  'radial-gradient(ellipse 54% 50% at 18% 24%, rgba(104, 124, 255, 0.82), transparent 70%)',
  'radial-gradient(ellipse 48% 46% at 78% 18%, rgba(186, 108, 222, 0.7), transparent 70%)',
  'radial-gradient(ellipse 50% 46% at 86% 82%, rgba(255, 158, 138, 0.62), transparent 70%)',
  'radial-gradient(ellipse 46% 44% at 14% 86%, rgba(76, 196, 218, 0.6), transparent 70%)',
  'radial-gradient(ellipse 40% 40% at 52% 52%, rgba(236, 130, 180, 0.34), transparent 72%)',
  'linear-gradient(150deg, #2a3170 0%, #3b2d6b 50%, #52306a 100%)',
];

const FIELDS = { site: SITE_FIELDS, readme: README_FIELDS };

export const TINTS = {
  site: 'rgba(8, 12, 14, 0.2)',
  readme: 'rgba(10, 10, 20, 0.3)',
};

export const backdropHtml = ({ kind }) => `<!doctype html><html><head><meta charset="utf-8"><style>
html, body { margin: 0; width: ${BACKDROP_WIDTH}px; height: ${BACKDROP_HEIGHT}px; overflow: hidden; }
#wall { width: ${BACKDROP_WIDTH}px; height: ${BACKDROP_HEIGHT}px; background: ${FIELDS[kind].join(', ')}; }
</style></head><body><div id="wall"></div></body></html>`;
