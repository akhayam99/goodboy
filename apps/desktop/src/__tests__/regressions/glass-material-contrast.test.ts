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
  type Token,
} from '../../test/styleTokens';
import type { Rgb } from '../../test/colorMath';

const BODY_FLOOR = 4.5;
const BLUR_CEILING_PX = 20;
const BLUR_RADIUS = /blur\((\d+(?:\.\d+)?)px\)/g;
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

const PAGE_TOKENS = ['background', 'drawer', 'subtle', 'muted', 'elevated', 'nested'] as const;

const FRAME_TEXTS = ['frame-foreground', 'frame-muted', 'frame-faint'] as const;

const GRAPHIC_FLOOR = 3;

const FRAME_MARKS = ['warning-mark', 'info', 'danger', 'success', 'merged', 'unread'] as const;

type NativeSidebar = {
  readonly fill: number;
  readonly fillAlpha: number;
  readonly tone: number;
  readonly keep: (...values: ReadonlyArray<number>) => number;
};

const NATIVE_SIDEBAR: Readonly<Record<Theme, NativeSidebar>> = {
  dark: { fill: 0.1569, fillAlpha: 0.8, tone: 0.14, keep: Math.max },
  light: { fill: 0.9647, fillAlpha: 0.84, tone: 0.915, keep: Math.min },
};

const DESKTOPS: ReadonlyArray<readonly [string, Rgb]> = [
  ['white', [1, 1, 1]],
  ['black', [0, 0, 0]],
  ['red', [1, 0, 0]],
  ['yellow', [1, 1, 0]],
  ['green', [0, 1, 0]],
  ['cyan', [0, 1, 1]],
  ['blue', [0, 0, 1]],
  ['magenta', [1, 0, 1]],
];

type DesktopParams = ThemeParams & { readonly desktop: Rgb };

const throughSidebar = ({ theme, desktop }: DesktopParams): Rgb => {
  const { fill, fillAlpha, tone, keep } = NATIVE_SIDEBAR[theme];
  const mixed = over({ top: [fill, fill, fill], base: desktop, alpha: fillAlpha });
  return [keep(mixed[0], tone), keep(mixed[1], tone), keep(mixed[2], tone)];
};

const canvasTokenOf = ({ theme }: ThemeParams): Token => {
  const value = String(
    declarationOf({ theme, pattern: /--material-canvas: (oklch\([^)]+\));/ })[1],
  );
  const token = resolveToken({ declared: new Map([['canvas', value]]), name: 'canvas' });
  if (token === null) {
    throw new Error(`the ${theme} canvas tint does not resolve`);
  }
  return token;
};

const frameOver = ({ theme, desktop }: DesktopParams): Rgb => {
  const tint = canvasTokenOf({ theme });
  return over({
    top: tint.rgb,
    base: throughSidebar({ theme, desktop }),
    alpha: tint.alpha,
  });
};

type FailuresParams = ThemeParams & {
  readonly overlay: string | null;
  readonly texts: ReadonlyArray<string>;
  readonly floor: number;
};

const frameFailuresOf = ({ theme, overlay, texts, floor }: FailuresParams) =>
  DESKTOPS.flatMap(([desktopName, desktop]) => {
    const frame = frameOver({ theme, desktop });
    const wash = overlay === null ? null : tokenOf({ theme, name: overlay });
    const surface = wash === null ? frame : over({ top: wash.rgb, base: frame, alpha: wash.alpha });
    return texts
      .map((text) => ({
        pair: `${text} on ${overlay ?? 'the frame'} over a ${desktopName} desktop`,
        ratio: contrastRatio({ first: tokenOf({ theme, name: text }).rgb, second: surface }),
      }))
      .filter(({ ratio }) => ratio < floor);
  });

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

  it.each(THEME_NAMES)('%s: the text of the frame stays at AA over any desktop', (theme) => {
    expect(
      frameFailuresOf({ theme, overlay: null, texts: FRAME_TEXTS, floor: BODY_FLOOR }),
    ).toEqual([]);
    expect(
      frameFailuresOf({ theme, overlay: 'overlay-hover', texts: FRAME_TEXTS, floor: BODY_FLOOR }),
    ).toEqual([]);
    expect(
      frameFailuresOf({ theme, overlay: 'frame-field', texts: ['frame-muted'], floor: BODY_FLOOR }),
    ).toEqual([]);
  });

  it.each(THEME_NAMES)(
    '%s: every state mark and the focus ring keep 3:1 on the frame over any desktop',
    (theme) => {
      expect(
        frameFailuresOf({
          theme,
          overlay: null,
          texts: [...FRAME_MARKS, 'focus-ring'],
          floor: GRAPHIC_FLOOR,
        }),
      ).toEqual([]);
    },
  );

  it.each(THEME_NAMES)('%s: the frame keeps the same text at AA with glass off', (theme) => {
    const chrome = tokenOf({ theme, name: 'chrome' }).rgb;
    const failures = FRAME_TEXTS.filter(
      (text) =>
        contrastRatio({ first: tokenOf({ theme, name: text }).rgb, second: chrome }) < BODY_FLOOR,
    );

    expect(failures).toEqual([]);
  });

  it.each(THEME_NAMES)('%s: glass redraws no surface and no control of the page', (theme) => {
    const block = glassBlockOf({ theme });

    expect(PAGE_TOKENS.filter((name) => block.includes(`--color-${name}:`))).toEqual([]);
    expect(block).not.toMatch(/button|segment|overlay|elevation-(?:xs|sm|md)|radius/);
  });

  it.each(THEME_NAMES)('keeps every %s glass blur under the ceiling', (theme) => {
    const radii = [...glassBlockOf({ theme }).matchAll(BLUR_RADIUS)].map((match) =>
      Number(match[1]),
    );
    expect(radii.length).toBeGreaterThan(0);
    expect(radii.filter((radius) => radius > BLUR_CEILING_PX)).toEqual([]);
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
    expect(block).toContain('--material-canvas: var(--color-chrome);');
  });
});
