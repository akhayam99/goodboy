const WIDTH = 1208;
const HEIGHT = 529;
const DENSITIES = [1, 2, 3];

export const HERO_SOURCE = {
  width: WIDTH,
  height: HEIGHT,
  sizes: '(max-width: 600px) calc(100vw - 82px), (max-width: 1320px) calc(100vw - 114px), 1208px',
  src: `/hero/hero-dark-${WIDTH}.webp`,
  srcSet: DENSITIES.map(
    (density) => `/hero/hero-dark-${WIDTH * density}.webp ${WIDTH * density}w`,
  ).join(', '),
};
