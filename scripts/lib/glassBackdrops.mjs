export const BACKDROP_WIDTH = 3840;
export const BACKDROP_HEIGHT = 2400;

const RIDGES = [
  [[0, 58], [12, 52], [26, 57], [40, 48], [55, 55], [70, 46], [84, 53], [100, 49]],
  [[0, 68], [15, 62], [30, 67], [46, 60], [60, 66], [76, 59], [90, 64], [100, 61]],
  [[0, 80], [18, 74], [34, 79], [50, 72], [68, 78], [84, 73], [100, 77]],
  [[0, 92], [20, 87], [44, 91], [66, 86], [86, 90], [100, 88]],
];

const PALETTES = {
  site: {
    sky: [[0, '#172328'], [0.55, '#2f4248'], [1, '#4b6066']],
    glow: '#9cc0c4',
    glowOpacity: 0.4,
    ridges: ['#33474c', '#263840', '#1c2a30', '#131d22'],
  },
  readme: {
    sky: [[0, '#1c2533'], [0.55, '#3a4a5e'], [1, '#56677a']],
    glow: '#9fb3c8',
    glowOpacity: 0.55,
    ridges: ['#3b4b5d', '#2c3a4b', '#1f2a37', '#151d27'],
  },
};

export const TINTS = {
  site: 'rgba(8, 12, 14, 0.2)',
  readme: 'rgba(10, 10, 20, 0.3)',
};

const ridgePath = ({ points, fill }) => {
  const line = points
    .map(([x, y]) => `${(x * BACKDROP_WIDTH) / 100} ${(y * BACKDROP_HEIGHT) / 100}`)
    .join(' L');
  return `<path d="M0 ${BACKDROP_HEIGHT} L${line} L${BACKDROP_WIDTH} ${BACKDROP_HEIGHT} Z" fill="${fill}"/>`;
};

export const backdropHtml = ({ kind }) => {
  const palette = PALETTES[kind];
  const stops = palette.sky.map(([offset, color]) => `<stop offset="${offset}" stop-color="${color}"/>`).join('');
  const layers = RIDGES.map((points, index) => ridgePath({ points, fill: palette.ridges[index] })).join('');
  return `<!doctype html><html><head><meta charset="utf-8"><style>html, body { margin: 0; overflow: hidden; }</style></head><body><svg xmlns="http://www.w3.org/2000/svg" width="${BACKDROP_WIDTH}" height="${BACKDROP_HEIGHT}"><defs><linearGradient id="sky" x1="0" y1="0" x2="0" y2="1">${stops}</linearGradient><radialGradient id="glow" cx="0.62" cy="0.42" r="0.5"><stop offset="0" stop-color="${palette.glow}" stop-opacity="${palette.glowOpacity}"/><stop offset="1" stop-color="${palette.glow}" stop-opacity="0"/></radialGradient><filter id="soft"><feGaussianBlur stdDeviation="6"/></filter></defs><rect width="${BACKDROP_WIDTH}" height="${BACKDROP_HEIGHT}" fill="url(#sky)"/><rect width="${BACKDROP_WIDTH}" height="${BACKDROP_HEIGHT}" fill="url(#glow)"/><g filter="url(#soft)">${layers}</g></svg></body></html>`;
};
