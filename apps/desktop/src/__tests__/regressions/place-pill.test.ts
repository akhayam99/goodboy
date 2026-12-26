// @vitest-environment node
import { readFileSync } from 'fs';
import { describe, expect, it } from 'vitest';
import {
  STYLES_PATH,
  THEME_NAMES,
  contrastRatio,
  resolveToken,
  tokenOf,
} from '../../test/styleTokens';
import { productSources } from './scanControls';

const TEXT_FLOOR = 4.5;
const GRAPHIC_FLOOR = 3;

const TEXTS = ['muted-foreground', 'faint-foreground', 'warning', 'danger', 'success'] as const;
const MARKS = ['warning-mark', 'info', 'merged', 'unread', 'idle'] as const;
const LIGHT_TONES = [
  'warning',
  'warning-mark',
  'danger',
  'success',
  'info',
  'merged',
  'draft',
  'unread',
  'idle',
] as const;

const PILL_OWNER = 'packages/ui/src/selectedRow.ts';

const css = readFileSync(STYLES_PATH, 'utf8');

const start = css.indexOf('@utility place-pill {');
const block = css.slice(start, css.indexOf('\n}', start));

type NameParams = { readonly name: string };

const inPill = ({ name }: NameParams) => {
  const value = block.match(new RegExp(`--color-${name}: ([^;]+);`))?.[1] ?? '';
  const token = resolveToken({ declared: new Map([[name, value]]), name });
  if (token === null) {
    throw new Error(`place-pill sets no --color-${name}`);
  }
  return token.rgb;
};

describe('the pill that says where you are', () => {
  it('is a solid light fill in both themes, with ink at 7:1', () => {
    for (const theme of THEME_NAMES) {
      const pill = tokenOf({ theme, name: 'pill' });
      expect(pill.alpha).toBe(1);
      expect(
        contrastRatio({ first: tokenOf({ theme, name: 'on-pill' }).rgb, second: pill.rgb }),
      ).toBeGreaterThanOrEqual(7);
    }
  });

  it('gives its content the light palette, since it is light in both themes', () => {
    expect(
      LIGHT_TONES.filter(
        (name) => String(inPill({ name })) !== String(tokenOf({ theme: 'light', name }).rgb),
      ),
    ).toEqual([]);
  });

  it.each(THEME_NAMES)('keeps text at AA and marks at 3:1 on the %s pill', (theme) => {
    const pill = tokenOf({ theme, name: 'pill' }).rgb;
    const ratioOf = ({ name }: NameParams) =>
      contrastRatio({ first: inPill({ name }), second: pill });

    expect(TEXTS.filter((name) => ratioOf({ name }) < TEXT_FLOOR)).toEqual([]);
    expect(MARKS.filter((name) => ratioOf({ name }) < GRAPHIC_FLOOR)).toEqual([]);
  });

  it('keeps the focus ring readable on the pill it is drawn in', () => {
    for (const theme of THEME_NAMES) {
      expect(
        contrastRatio({
          first: tokenOf({ theme, name: 'focus-ring' }).rgb,
          second: tokenOf({ theme, name: 'pill' }).rgb,
        }),
      ).toBeGreaterThanOrEqual(GRAPHIC_FLOOR);
    }
    expect(block).toContain('var(--tw-ring-shadow');
  });

  it('has one owner, so nothing else in the app takes the look', () => {
    expect(
      productSources()
        .filter(({ text }) => /place-pill|(?<![\w-])(?:bg|text)-(?:on-)?pill(?![\w-])/.test(text))
        .map(({ path }) => path),
    ).toEqual([PILL_OWNER]);
  });
});
