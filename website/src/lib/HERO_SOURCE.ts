const WIDTH = 1208;
const HEIGHT = 529;
const DENSITIES = [1, 2, 3];

type ThemeParams = {
  readonly theme: 'dark' | 'light';
};

const themeSource = ({ theme }: ThemeParams) => ({
  theme,
  src: `/hero/hero-${theme}-${WIDTH}.webp`,
  srcSet: DENSITIES.map(
    (density) => `/hero/hero-${theme}-${WIDTH * density}.webp ${WIDTH * density}w`,
  ).join(', '),
});

export const HERO_SOURCE = {
  width: WIDTH,
  height: HEIGHT,
  sizes: '(max-width: 600px) calc(100vw - 82px), (max-width: 1320px) calc(100vw - 114px), 1208px',
  themes: [themeSource({ theme: 'dark' }), themeSource({ theme: 'light' })],
};
