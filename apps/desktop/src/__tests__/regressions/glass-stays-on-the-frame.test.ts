// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { describe, expect, it } from 'vitest';
import { productSources } from './scanControls';

const css = readFileSync(join(__dirname, '..', '..', 'styles.css'), 'utf8');

const GLASS_FORK = /in-data-\[material/;

const CONTROL_MATERIAL = /(?<![\w-])material-(?!floating(?![\w-]))[a-z]+/;

const RESTING_SHADOW = /(?<![\w-])shadow-(?:xs|sm)(?![\w-])/;

type OffendersParams = {
  readonly pattern: RegExp;
};

const offendersOf = ({ pattern }: OffendersParams): ReadonlyArray<string> =>
  productSources()
    .filter(({ text }) => pattern.test(text))
    .map(({ path }) => path);

describe('glass sits on the frame and on what floats, never on a control', () => {
  it('leaves one material utility, the one of a floating layer', () => {
    expect([...css.matchAll(/@utility (material-[a-z-]+)/g)].map((match) => match[1])).toEqual([
      'material-floating',
    ]);
  });

  it('lets no button, tab, row, field or card name a material', () => {
    expect(offendersOf({ pattern: CONTROL_MATERIAL })).toEqual([]);
  });

  it('draws every control the same with glass on and off', () => {
    expect(offendersOf({ pattern: GLASS_FORK })).toEqual([]);
  });

  it('gives nothing on the page a resting shadow', () => {
    expect(css).not.toMatch(/--(?:shadow|elevation)-(?:xs|sm|button-secondary)/);
    expect(offendersOf({ pattern: RESTING_SHADOW })).toEqual([]);
  });
});
