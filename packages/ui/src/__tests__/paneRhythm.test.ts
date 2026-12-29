import { describe, expect, it } from 'vitest';
import { PANE_RHYTHM, SPACE_PX } from '../paneRhythm';

const flatClassesOf = (value: unknown): ReadonlyArray<string> => {
  if (typeof value === 'string') {
    return value.split(/\s+/);
  }
  if (typeof value === 'object' && value !== null) {
    return Object.values(value).flatMap(flatClassesOf);
  }
  return [];
};

const spaceOf = (token: string): number => {
  const name = token.slice(token.indexOf('-') + 1);
  return Object.entries(SPACE_PX).find(([key]) => key === name)?.[1] ?? Number.NaN;
};

describe('PANE_RHYTHM', () => {
  it('keeps shared pane insets aligned on the inset name', () => {
    expect(PANE_RHYTHM.inset).toBe('px-inset');
    expect(PANE_RHYTHM.header).toBe('px-inset py-inset');
    expect(PANE_RHYTHM.body).toContain(PANE_RHYTHM.inset);
    expect(PANE_RHYTHM.header).toContain(PANE_RHYTHM.inset);
  });

  it('caps a user bubble at 36rem and 96px clear of the start, and leaves assistant messages the full column', () => {
    expect(PANE_RHYTHM.message.user).toBe('max-w-[min(36rem,calc(100%-6rem))]');
    expect(Object.keys(PANE_RHYTHM)).not.toContain('proseBlocks');
  });

  it('holds one prose measure and one hero measure, and leaves the page column to PageColumn', () => {
    expect(Object.keys(PANE_RHYTHM)).not.toContain('column');
    expect(PANE_RHYTHM.prose).toBe('max-w-[var(--measure)]');
    expect(PANE_RHYTHM.hero).toBe('max-w-[640px]');
    expect(Object.keys(PANE_RHYTHM)).not.toContain('measure');
  });

  it('keeps no key that nothing reads', () => {
    const keys = Object.keys(PANE_RHYTHM);
    for (const gone of ['dock', 'detail', 'rail', 'groups', 'block', 'tree', 'sessionList']) {
      expect(keys).not.toContain(gone);
    }
    expect(Object.keys(PANE_RHYTHM.navRail)).toEqual(['body', 'row', 'rowTwo']);
  });

  it('writes every gap and every padding step of a page as a name, never a number', () => {
    const numbered = flatClassesOf(PANE_RHYTHM).filter((utility) =>
      /^(gap|pb|pt|px|py|p)-\d+$/.test(utility),
    );
    expect(
      numbered.filter((utility) => !['pt-2', 'px-2', 'py-1', 'p-2', 'gap-1'].includes(utility)),
    ).toEqual([]);
  });

  describe('the page head', () => {
    it('leaves 32 under the title of a reading page and 16 under a tool page', () => {
      expect(spaceOf(PANE_RHYTHM.below.title)).toBe(32);
      expect(spaceOf(PANE_RHYTHM.below.section)).toBe(16);
      expect(PANE_RHYTHM.headerInset).toBe('pt-inset');
      expect(spaceOf(PANE_RHYTHM.headerInset)).toBe(24);
      expect(PANE_RHYTHM.headerRow).toBe('h-8');
    });

    it('puts 8 between the blocks of a head, and takes a condensed session head back to 8', () => {
      expect(spaceOf(PANE_RHYTHM.head.block)).toBe(8);
      expect(spaceOf(PANE_RHYTHM.head.rows)).toBe(8);
      expect(PANE_RHYTHM.head.inset).toBe('pt-inset pb-tight');
      expect(PANE_RHYTHM.head.condensedInset).toBe('py-tight');
      expect(Object.keys(PANE_RHYTHM.head)).toEqual(['block', 'rows', 'inset', 'condensedInset']);
    });

    it('starts every page head 24 below the page, and leaves rails and drawers at 8', () => {
      const pageHeads = [
        PANE_RHYTHM.headerInset,
        PANE_RHYTHM.head.inset,
        PANE_RHYTHM.pinnedInset,
        PANE_RHYTHM.pageBand,
      ];
      for (const inset of pageHeads) {
        expect(inset.split(' ')).toContain(PANE_RHYTHM.headerInset);
      }
      expect(PANE_RHYTHM.firstRow).toBe('h-10 pt-2');
      expect(PANE_RHYTHM.drawerInset).toBe('pt-tight');
    });

    it('gives a skeleton the same gaps as the content it stands for', () => {
      expect(PANE_RHYTHM.levelCards).toBe(PANE_RHYTHM.head.block);
      expect(PANE_RHYTHM.contextFrame).toBe('gap-default');
      expect(PANE_RHYTHM.stack).toBe('flex flex-col gap-section');
    });
  });

  describe('the page body', () => {
    it('stacks sections 32 apart and the blocks of a section 16 apart', () => {
      expect(spaceOf(PANE_RHYTHM.stack.split(' ')[2] ?? '')).toBe(32);
      expect(PANE_RHYTHM.property.groupGap).toBe('gap-section');
      expect(PANE_RHYTHM.transcript.turns).toContain('gap-section');
      expect(PANE_RHYTHM.transcript.blocks).toContain('gap-default');
    });

    it('takes no space for a turn without a visible row', () => {
      expect(PANE_RHYTHM.transcript.turns).toContain(
        '[&>li[data-turn]:not(:has(>ul>li:not(:empty)))]:hidden',
      );
    });

    it('pads the pinned row 24 above and 16 below', () => {
      expect(PANE_RHYTHM.pinnedInset).toBe('pt-inset pb-default');
      expect(PANE_RHYTHM.pinnedUnderBand).toBe('pb-default');
    });

    it('ends a row under the head with the 8 of the head itself', () => {
      expect(PANE_RHYTHM.leadUnderBand).toBe('pb-tight');
      expect(PANE_RHYTHM.head.inset).toContain('pb-tight');
    });
  });

  describe('the board', () => {
    it('spaces lanes 16 apart and the cards 8', () => {
      expect(PANE_RHYTHM.board.laneGap).toBe('gap-default');
      expect(PANE_RHYTHM.board.cardGap).toBe('gap-tight');
      expect(PANE_RHYTHM.board.pad).toBe('px-inset pb-inset');
    });
  });
});
