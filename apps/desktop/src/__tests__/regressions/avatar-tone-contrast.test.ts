// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { oklchToSrgb } from '../../test/colorMath';
import { THEME_BLOCKS, THEME_NAMES, contrastRatio, type Theme } from '../../test/styleTokens';

const BODY_FLOOR = 4.5;
const HUE_STEP = 5;
const HUES = Array.from({ length: 360 / HUE_STEP }, (_, index) => index * HUE_STEP);

type ValueParams = { readonly theme: Theme; readonly name: string };

const valueOf = ({ theme, name }: ValueParams): number => {
  const matches = [...THEME_BLOCKS[theme].matchAll(new RegExp(`--${name}: ([\\d.]+);`, 'g'))];
  const last = matches.at(-1);
  if (last === undefined) {
    throw new Error(`styles.css has no --${name} for ${theme}`);
  }
  return Number(last[1]);
};

describe.each(THEME_NAMES)('%s avatar monogram', (theme) => {
  it('keeps the initials readable on their own fill at every hue', () => {
    const fillLightness = valueOf({ theme, name: 'avatar-fill-lightness' });
    const fillChroma = valueOf({ theme, name: 'avatar-fill-chroma' });
    const inkLightness = valueOf({ theme, name: 'avatar-ink-lightness' });
    const inkChroma = valueOf({ theme, name: 'avatar-ink-chroma' });
    const failures = HUES.map((hue) => ({
      hue,
      ratio: contrastRatio({
        first: oklchToSrgb(inkLightness, inkChroma, hue),
        second: oklchToSrgb(fillLightness, fillChroma, hue),
      }),
    })).filter(({ ratio }) => ratio < BODY_FLOOR);
    expect(failures).toEqual([]);
  });

  it('sits the fill on the side of the theme', () => {
    const fillLightness = valueOf({ theme, name: 'avatar-fill-lightness' });
    expect(theme === 'dark' ? fillLightness < 0.5 : fillLightness > 0.5).toBe(true);
  });
});
