// @vitest-environment node
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import { oklchToSrgb, type Rgb } from '../../test/colorMath';
import {
  STYLES_PATH,
  THEME_NAMES,
  contrastRatio,
  over,
  tokenOf,
  type Theme,
} from '../../test/styleTokens';

const BODY_FLOOR = 4.5;
const TEXTS = ['foreground', 'muted-foreground', 'faint-foreground'] as const;
const BACKDROPS = ['background', 'subtle', 'elevated', 'floating', 'primary-solid'] as const;

const CSS = readFileSync(STYLES_PATH, 'utf8');

const GLASS_HEADERS: Readonly<Record<Theme, string>> = {
  dark: "\nhtml[data-material='glass'] {\n",
  light: "\nhtml[data-theme='light'][data-material='glass'] {\n",
};

type ThemeParams = { readonly theme: Theme };

type DeclarationParams = ThemeParams & { readonly pattern: RegExp };

const glassBlockOf = ({ theme }: ThemeParams): string => {
  const start = CSS.indexOf(GLASS_HEADERS[theme]);
  if (start === -1) {
    throw new Error(`styles.css has no glass block for ${theme}`);
  }
  return CSS.slice(start, CSS.indexOf('\n}', start));
};

const declarationOf = ({ theme, pattern }: DeclarationParams): RegExpMatchArray => {
  const match = glassBlockOf({ theme }).match(pattern);
  if (match === null) {
    throw new Error(`the ${theme} glass block has no ${pattern.source}`);
  }
  return match;
};

type Surface = 'floating' | 'chrome' | 'sheet';

const SURFACE_TOKEN: Readonly<Record<Surface, string>> = {
  floating: 'floating',
  chrome: 'chrome',
  sheet: 'background',
};

type MixParams = ThemeParams & { readonly surface: Surface };

const mixAlphaOf = ({ theme, surface }: MixParams): number =>
  Number(
    declarationOf({
      theme,
      pattern: new RegExp(
        `--material-${surface}: color-mix\\(in oklab, var\\(--color-${SURFACE_TOKEN[surface]}\\) ([\\d.]+)%, transparent\\);`,
      ),
    })[1],
  ) / 100;

const PANES = ['subtle', 'muted', 'elevated'] as const;

const paneAlphaOf = ({ theme }: ThemeParams): number =>
  Number(declarationOf({ theme, pattern: /--material-pane: ([\d.]+)%;/ })[1]) / 100;

type TintParams = ThemeParams & { readonly name: 'tint' | 'tint-far' };

const tintOf = ({ theme, name }: TintParams): Rgb => {
  const match = declarationOf({
    theme,
    pattern: new RegExp(`--material-${name}: oklch\\(([\\d.]+) ([\\d.]+) ([\\d.]+)\\);`),
  });
  return oklchToSrgb(Number(match[1]), Number(match[2]), Number(match[3]));
};

type ReadableParams = ThemeParams & { readonly surface: Rgb; readonly where: string };

const unreadableOn = ({ theme, surface, where }: ReadableParams) =>
  TEXTS.map((text) => ({
    pair: `${text} on ${where}`,
    ratio: contrastRatio({ first: tokenOf({ theme, name: text }).rgb, second: surface }),
  })).filter(({ ratio }) => ratio < BODY_FLOOR);

type TintsParams = ThemeParams & {
  readonly surface: Rgb;
  readonly alpha: number;
  readonly where: string;
};

const unreadableOverTints = ({ theme, surface, alpha, where }: TintsParams) => {
  const bases: ReadonlyArray<readonly [string, Rgb]> = [
    ['the tint', tintOf({ theme, name: 'tint' })],
    ['the far tint', tintOf({ theme, name: 'tint-far' })],
    ['the surround', tokenOf({ theme, name: 'surround' }).rgb],
  ];
  return bases.flatMap(([base, rgb]) =>
    unreadableOn({
      theme,
      where: `${where} over ${base}`,
      surface: over({ top: surface, base: rgb, alpha }),
    }),
  );
};

describe('the glass material keeps text readable', () => {
  it.each(THEME_NAMES)('%s: every text token on a glass floating surface stays at AA', (theme) => {
    const alpha = mixAlphaOf({ theme, surface: 'floating' });
    const floating = tokenOf({ theme, name: 'floating' }).rgb;
    const failures = BACKDROPS.flatMap((backdrop) =>
      unreadableOn({
        theme,
        where: `floating over ${backdrop}`,
        surface: over({ top: floating, base: tokenOf({ theme, name: backdrop }).rgb, alpha }),
      }),
    );

    expect(failures).toEqual([]);
  });

  it.each([
    ['chrome', 'chrome'],
    ['sheet', 'background'],
  ] as const)(
    'every text token on the glass %s over the window tints stays at AA',
    (surface, token) => {
      const failures = THEME_NAMES.flatMap((theme) =>
        unreadableOverTints({
          theme,
          surface: tokenOf({ theme, name: token }).rgb,
          alpha: mixAlphaOf({ theme, surface }),
          where: `${theme} ${surface}`,
        }),
      );

      expect(failures).toEqual([]);
    },
  );

  it.each(THEME_NAMES)(
    '%s: every text token on a lane or a card over the glass sheet stays at AA',
    (theme) => {
      const sheet = tokenOf({ theme, name: 'background' }).rgb;
      const sheetAlpha = mixAlphaOf({ theme, surface: 'sheet' });
      const bases = [
        tintOf({ theme, name: 'tint' }),
        tintOf({ theme, name: 'tint-far' }),
        tokenOf({ theme, name: 'surround' }).rgb,
      ];
      const failures = PANES.flatMap((pane) =>
        bases.flatMap((base, index) =>
          unreadableOn({
            theme,
            where: `${pane} on the sheet over base ${index}`,
            surface: over({
              top: tokenOf({ theme, name: pane }).rgb,
              base: over({ top: sheet, base, alpha: sheetAlpha }),
              alpha: paneAlphaOf({ theme }),
            }),
          }),
        ),
      );

      expect(failures).toEqual([]);
    },
  );

  it('turns opaque when the system asks for less transparency or less motion', () => {
    const fallback = CSS.slice(
      CSS.indexOf(
        '@media (prefers-reduced-transparency: reduce), (prefers-reduced-motion: reduce)',
      ),
    );
    const block = fallback.slice(0, fallback.indexOf('\n}\n'));

    expect(block).toContain('--material-blur: none;');
    expect(block).toContain('--material-floating: var(--color-floating);');
    expect(block).toContain('--material-chrome: var(--color-chrome);');
    expect(block).toContain('--material-sheet: var(--color-background);');
    expect(block).toContain('--material-pane: 100%;');
    expect(block).toContain('--material-sticky: initial;');
  });
});
