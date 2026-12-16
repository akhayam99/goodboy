// @vitest-environment node
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import {
  STYLES_PATH,
  THEME_NAMES,
  contrastRatio,
  over,
  tokenOf,
  type Theme,
} from '../../test/styleTokens';

const FLOOR = 3;
const SURFACES = ['background', 'drawer', 'chrome'] as const;
const CSS = readFileSync(STYLES_PATH, 'utf8');
const QUIET_SHARE = 0.56;

type Rgb = readonly [number, number, number];

type UtilityParams = { readonly name: string };

const utilityBody = ({ name }: UtilityParams): string => {
  const start = CSS.indexOf(`@utility ${name} {`);
  if (start < 0) {
    throw new Error(`utility ${name} missing`);
  }
  return CSS.slice(start, CSS.indexOf('\n}\n', start));
};

type TokenParams = { readonly theme: Theme; readonly name: string };

const rgbOf = ({ theme, name }: TokenParams): Rgb => tokenOf({ theme, name }).rgb;

type ThemeParams = { readonly theme: Theme };

const quietBarOf = ({ theme }: ThemeParams): Rgb =>
  over({
    top: rgbOf({ theme, name: 'foreground' }),
    base: rgbOf({ theme, name: 'background' }),
    alpha: QUIET_SHARE,
  });

type FailureParams = {
  readonly theme: Theme;
  readonly mark: Rgb;
  readonly against: ReadonlyArray<string>;
};

const failuresOf = ({ theme, mark, against }: FailureParams) =>
  against
    .map((name) => ({
      name,
      ratio: contrastRatio({ first: mark, second: rgbOf({ theme, name }) }),
    }))
    .filter(({ ratio }) => ratio < FLOOR);

describe('drop marks keep 3:1', () => {
  it.each(THEME_NAMES)('%s: the quiet edge bar on background, drawer and shell', (theme) => {
    expect(failuresOf({ theme, mark: quietBarOf({ theme }), against: SURFACES })).toEqual([]);
  });

  it.each(THEME_NAMES)('%s: the armed bar and the landing stroke on every surface', (theme) => {
    const mark = rgbOf({ theme, name: 'primary' });
    expect(failuresOf({ theme, mark, against: SURFACES })).toEqual([]);
  });

  it.each(THEME_NAMES)('%s: the stroke and the insert line on the opaque wash', (theme) => {
    const mark = rgbOf({ theme, name: 'primary' });
    expect(failuresOf({ theme, mark, against: ['landing-wash'] })).toEqual([]);
  });
});

describe('drop marks stay readable over a wallpaper', () => {
  it.each(['drop-edge', 'drop-edge-armed', 'drop-landing'])(
    '%s carries a 1px halo of the background colour',
    (name) => {
      expect(utilityBody({ name })).toContain('0 0 0 1px var(--color-background)');
    },
  );

  it('fills the landing opaque, never a translucent wash', () => {
    const body = utilityBody({ name: 'drop-landing' });
    expect(body).toContain('background-color: var(--color-landing-wash);');
    expect(body).toContain('inset 0 0 0 2px var(--color-primary)');
    expect(body).not.toContain('transparent');
    expect(body).not.toContain('backdrop-filter');
  });

  it('washes a tab head with a translucent tint, so its tabs stay readable', () => {
    expect(utilityBody({ name: 'drop-wash' })).toContain(
      'color-mix(in oklab, var(--color-primary) 14%, transparent)',
    );
  });

  it('draws the quiet bar at 56 percent of the text colour', () => {
    expect(utilityBody({ name: 'drop-edge' })).toContain('var(--color-foreground) 56%');
  });

  it('draws the insert line 2 by 24 in primary', () => {
    const body = utilityBody({ name: 'drop-insert' });
    expect(body).toContain('width: 2px;');
    expect(body).toContain('height: 24px;');
    expect(body).toContain('background-color: var(--color-primary);');
  });
});

describe('drop marks under forced colors', () => {
  it.each([
    ['drop-edge', 'CanvasText'],
    ['drop-edge-armed', 'Highlight'],
    ['drop-insert', 'Highlight'],
  ])('%s is %s', (name, color) => {
    const body = utilityBody({ name });
    expect(body).toContain('forced-colors: active');
    expect(body).toContain(`background-color: ${color};`);
  });

  it('draws the landing as a 2px Highlight border on Canvas with no shadow', () => {
    expect(utilityBody({ name: 'drop-landing' })).toMatch(
      /forced-colors: active\) \{\s*background-color: Canvas;\s*box-shadow: none;\s*border: 2px solid Highlight;/,
    );
  });
});

describe('drop marks never move', () => {
  it.each(['drop-edge', 'drop-edge-armed', 'drop-landing', 'drop-insert', 'drop-wash'])(
    '%s has no transition and no animation',
    (name) => {
      const body = utilityBody({ name });
      expect(body).not.toContain('transition');
      expect(body).not.toContain('animation');
    },
  );

  it('retired the flying outline', () => {
    expect(CSS).not.toContain('@utility drop-ghost');
  });
});
