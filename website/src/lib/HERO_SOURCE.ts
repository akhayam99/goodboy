const WIDTH = 1208;
const HEIGHT = 533;
const WIDTHS = [400, 800, 1208, 2000, 2416, 3624];

export const HERO_SOURCE = {
  width: WIDTH,
  height: HEIGHT,
  sizes: '(max-width: 600px) calc(100vw - 82px), (max-width: 1320px) calc(100vw - 114px), 1208px',
  src: `/hero/hero-dark-${WIDTH}.webp`,
  srcSet: WIDTHS.map((width) => `/hero/hero-dark-${width}.webp ${width}w`).join(', '),
};
