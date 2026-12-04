export type HeroTheme = 'dark' | 'light';

export const HERO_THEMES: ReadonlyArray<HeroTheme> = ['dark', 'light'];

export const HERO_WIDTH = 1208;
export const HERO_HEIGHT = 529;
export const HERO_SIZES =
  '(max-width: 600px) calc(100vw - 82px), (max-width: 1320px) calc(100vw - 114px), 1208px';

const DENSITIES = [1, 2, 3];

type ThemeParams = {
  readonly theme: HeroTheme;
};

export const heroSrc = ({ theme }: ThemeParams): string => `/hero/hero-${theme}-${HERO_WIDTH}.webp`;

export const heroSrcSet = ({ theme }: ThemeParams): string =>
  DENSITIES.map(
    (density) => `/hero/hero-${theme}-${HERO_WIDTH * density}.webp ${HERO_WIDTH * density}w`,
  ).join(', ');
