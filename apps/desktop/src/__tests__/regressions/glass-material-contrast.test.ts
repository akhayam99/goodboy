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

type MixParams = ThemeParams & { readonly surface: 'floating' | 'chrome' };

const mixAlphaOf = ({ theme, surface }: MixParams): number =>
  Number(
    declarationOf({
      theme,
      pattern: new RegExp(
        `--material-${surface}: color-mix\\(in oklab, var\\(--color-${surface}\\) ([\\d.]+)%, transparent\\);`,
      ),
    })[1],
  ) / 100;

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

  it.each(THEME_NAMES)('%s: every text token on the glass window frame stays at AA', (theme) => {
    const alpha = mixAlphaOf({ theme, surface: 'chrome' });
    const chrome = tokenOf({ theme, name: 'chrome' }).rgb;
    const bases: ReadonlyArray<readonly [string, Rgb]> = [
      ['the tint', tintOf({ theme, name: 'tint' })],
      ['the far tint', tintOf({ theme, name: 'tint-far' })],
      ['the surround', tokenOf({ theme, name: 'surround' }).rgb],
    ];
    const failures = bases.flatMap(([where, base]) =>
      unreadableOn({
        theme,
        where: `chrome over ${where}`,
        surface: over({ top: chrome, base, alpha }),
      }),
    );

    expect(failures).toEqual([]);
  });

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
  });
});
