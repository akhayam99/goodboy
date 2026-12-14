// @vitest-environment node
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import {
  STYLES_PATH,
  THEME_NAMES,
  contrastRatio,
  over,
  resolveToken,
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

const floatingAlphaOf = ({ theme }: ThemeParams): number =>
  Number(
    declarationOf({
      theme,
      pattern:
        /--material-floating: color-mix\(in oklab, var\(--color-floating\) ([\d.]+)%, transparent\);/,
    })[1],
  ) / 100;

const CONTENT_TOKENS = ['background', 'subtle', 'muted', 'elevated', 'drawer'] as const;

describe('the glass material keeps text readable', () => {
  it.each(THEME_NAMES)('%s: every text token on a glass floating surface stays at AA', (theme) => {
    const alpha = floatingAlphaOf({ theme });
    const floating = tokenOf({ theme, name: 'floating' }).rgb;
    const failures = BACKDROPS.flatMap((backdrop) =>
      TEXTS.map((text) => ({
        pair: `${text} on floating over ${backdrop}`,
        ratio: contrastRatio({
          first: tokenOf({ theme, name: text }).rgb,
          second: over({ top: floating, base: tokenOf({ theme, name: backdrop }).rgb, alpha }),
        }),
      })).filter(({ ratio }) => ratio < BODY_FLOOR),
    );

    expect(failures).toEqual([]);
  });

  it.each(THEME_NAMES)('%s: glass leaves every content surface opaque', (theme) => {
    const block = glassBlockOf({ theme });
    const touched = CONTENT_TOKENS.filter((name) => block.includes(`--color-${name}:`));

    expect(touched).toEqual([]);
  });

  it.each(THEME_NAMES)('%s: every text token on the glass window canvas stays at AA', (theme) => {
    const value = String(declarationOf({ theme, pattern: /--color-chrome: (oklch\([^)]+\));/ })[1]);
    const canvas = resolveToken({ declared: new Map([['chrome', value]]), name: 'chrome' });
    if (canvas === null || canvas.alpha < 1) {
      throw new Error(`the ${theme} glass canvas is not an opaque oklch color`);
    }
    const failures = TEXTS.map((text) => ({
      text,
      ratio: contrastRatio({ first: tokenOf({ theme, name: text }).rgb, second: canvas.rgb }),
    })).filter(({ ratio }) => ratio < BODY_FLOOR);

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
    expect(block).toContain('--material-pane-rim: 0 0 #0000;');
  });
});
