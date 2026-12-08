// @vitest-environment node
import { readFileSync } from 'fs';
import { join } from 'path';
import { compile } from 'tailwindcss';
import { describe, expect, it } from 'vitest';
import { BOARD_LANE_GAP_PX, cn, EDGE_PX, PANE_GROUPS_GAP_PX, SPACE_PX } from '@goodboy/ui';

const STYLES = readFileSync(join(__dirname, '..', '..', 'styles.css'), 'utf8');

const SPACING_TOKEN = /^\s*--spacing-([a-z]+):\s*(\d+)px;\s*$/;

const tokensOf = ({ css }: { readonly css: string }): Readonly<Record<string, number>> =>
  Object.fromEntries(
    css.split('\n').flatMap((line) => {
      const match = SPACING_TOKEN.exec(line);
      return match === null ? [] : [[match[1] ?? '', Number(match[2])] as const];
    }),
  );

describe('the spacing names have one source and one mirror', () => {
  it('names tight 8, default 16, section 32 and inset 24 in the theme block of styles.css', () => {
    expect(tokensOf({ css: STYLES })).toEqual({ tight: 8, default: 16, section: 32, inset: 24 });
  });

  it('mirrors every token in SPACE_PX for the code that does arithmetic', () => {
    expect(SPACE_PX).toEqual(tokensOf({ css: STYLES }));
  });

  it('reads the two board and pane gaps from the mirror', () => {
    expect(BOARD_LANE_GAP_PX).toBe(SPACE_PX.default);
    expect(PANE_GROUPS_GAP_PX).toBe(SPACE_PX.section);
  });

  it('puts the column edges on the page inset and the card padding', () => {
    expect(EDGE_PX.text).toBe(SPACE_PX.inset);
    expect(EDGE_PX.actionsEnd).toBe(SPACE_PX.inset);
    expect(EDGE_PX.cardBleed).toBe(SPACE_PX.default);
    expect((EDGE_PX.text - EDGE_PX.cardBleed) % 8).toBe(0);
  });

  it('generates a utility for every role Tailwind is asked for', async () => {
    const block = STYLES.split('\n')
      .filter((line) => /^\s*--spacing(?:-[a-z]+)?:/.test(line))
      .join('\n');
    const { build } = await compile(`@theme {\n${block}\n}\n@tailwind utilities;`);
    const css = build([
      'gap-tight',
      'gap-default',
      'gap-section',
      'p-default',
      'pb-section',
      'px-inset',
      'py-inset',
      'pb-inset',
    ]);
    ['gap-tight', 'gap-default', 'gap-section', 'p-default', 'pb-section', 'px-inset'].forEach(
      (name) => {
        expect(css).toContain(`.${name} {`);
      },
    );
    expect(css).toContain('.py-inset {');
    expect(css).toContain('.pb-inset {');
  });

  it('lets a named class override its numeric twin in cn', () => {
    expect(cn('gap-2 gap-tight')).toBe('gap-tight');
    expect(cn('gap-tight gap-2')).toBe('gap-2');
    expect(cn('p-4 p-default')).toBe('p-default');
    expect(cn('px-6 px-inset', 'pb-8 pb-section')).toBe('px-inset pb-section');
    expect(cn('gap-tight gap-x-default')).toBe('gap-tight gap-x-default');
  });
});
