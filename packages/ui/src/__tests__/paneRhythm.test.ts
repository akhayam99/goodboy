import { describe, expect, it } from 'vitest';
import { HEADER_BAND_PX, HEADER_META_PX, PANE_GROUPS_GAP_REM, PANE_RHYTHM } from '../paneRhythm';
import { COLLAPSED_RAIL_WIDTH } from '../components/AppShell';

describe('PANE_RHYTHM', () => {
  it('keeps shared pane insets aligned', () => {
    expect(PANE_RHYTHM.header).toContain(PANE_RHYTHM.inset);
    expect(PANE_RHYTHM.body).toContain(PANE_RHYTHM.inset);
    expect(PANE_RHYTHM.dock).toContain(PANE_RHYTHM.inset);
    expect(PANE_RHYTHM.detail.band).toContain(PANE_RHYTHM.inset);
    expect(PANE_RHYTHM.detail.body).toContain(PANE_RHYTHM.inset);
  });

  it('indents a user message by a fixed start gap and leaves assistant messages the full column', () => {
    expect(PANE_RHYTHM.message.user).toBe('max-w-[calc(100%-3rem)]');
    expect(Object.keys(PANE_RHYTHM)).not.toContain('proseBlocks');
  });

  it('keeps the detail band shorter than the pane header it replaces', () => {
    expect(PANE_RHYTHM.detail.band).toBe('px-6 py-2');
    expect(PANE_RHYTHM.header).toBe('px-6 py-5');
  });

  it('holds one prose measure and one hero measure, and leaves the page column to PageColumn', () => {
    expect(Object.keys(PANE_RHYTHM)).not.toContain('column');
    expect(PANE_RHYTHM.prose).toBe('max-w-[var(--measure)]');
    expect(PANE_RHYTHM.hero).toBe('max-w-[640px]');
    expect(Object.keys(PANE_RHYTHM)).not.toContain('measure');
  });

  describe('the title band', () => {
    const pxOf = (token: string): number => Number(token.slice(token.indexOf('-') + 1)) * 4;

    it('is 48: 8 above, a 32 row, 8 below, for a title page and a section page alike', () => {
      const band =
        pxOf(PANE_RHYTHM.headerInset) + pxOf(PANE_RHYTHM.headerRow) + pxOf(PANE_RHYTHM.below.title);
      expect(band).toBe(HEADER_BAND_PX);
      expect(PANE_RHYTHM.below.section).toBe(PANE_RHYTHM.below.title);
    });

    it('adds 16 for a meta line', () => {
      expect(pxOf(PANE_RHYTHM.headerMeta)).toBe(HEADER_META_PX);
      expect(HEADER_BAND_PX + HEADER_META_PX).toBe(64);
    });
  });

  it('keeps the session head compact and the band under it wider than the title band', () => {
    const gapOf = (token: string): number => Number(token.slice(token.indexOf('-') + 1)) * 4;
    expect(gapOf(PANE_RHYTHM.head.trail)).toBe(24);
    expect(gapOf(PANE_RHYTHM.head.rows)).toBe(8);
    expect(gapOf(PANE_RHYTHM.head.under)).toBe(12);
    expect(gapOf(PANE_RHYTHM.block)).toBe(12);
    expect(gapOf(PANE_RHYTHM.head.under)).toBeGreaterThan(gapOf(PANE_RHYTHM.below.title));
  });

  it('gives the groups gap in rem to a slot that cancels it while closed', () => {
    expect(PANE_RHYTHM.groups).toContain(`gap-${PANE_GROUPS_GAP_REM * 4}`);
  });

  describe('the Sessions block in the column', () => {
    const pxOf = ({ classes, prefix }: { readonly classes: string; readonly prefix: string }) => {
      const found = classes.split(' ').find((entry) => entry.startsWith(`${prefix}-`));
      return found === undefined ? 0 : Number(found.slice(prefix.length + 1)) * 4;
    };

    it('puts the eyebrow, the door icons and the row icons on one left edge', () => {
      const eyebrow = pxOf({ classes: PANE_RHYTHM.sessionList.headerInset, prefix: 'pl' });
      const rowIcon =
        pxOf({ classes: PANE_RHYTHM.sessionList.pad, prefix: 'px' }) +
        pxOf({ classes: PANE_RHYTHM.sessionList.rowInset, prefix: 'px' });
      const doorIcon =
        pxOf({ classes: PANE_RHYTHM.navRail.inset, prefix: 'px' }) +
        pxOf({ classes: PANE_RHYTHM.navRail.door, prefix: 'px' });

      expect(eyebrow).toBe(16);
      expect(rowIcon).toBe(eyebrow);
      expect(doorIcon).toBe(eyebrow);
    });

    it('centers the sidebar icon column on the folded rail axis', () => {
      const slot = pxOf({ classes: PANE_RHYTHM.navRail.icon, prefix: 'w' });
      const doorIcon =
        pxOf({ classes: PANE_RHYTHM.navRail.inset, prefix: 'px' }) +
        pxOf({ classes: PANE_RHYTHM.navRail.door, prefix: 'px' });

      expect(PANE_RHYTHM.navRail.icon).toContain('justify-center');
      expect(doorIcon + slot / 2).toBe(COLLAPSED_RAIL_WIDTH / 2);
    });

    it('uses one vertical gap for the doors and the session rows', () => {
      expect(PANE_RHYTHM.sessionList.rowGap).toBe(PANE_RHYTHM.navRail.doorGap);
    });

    it('puts more space above a section label than below it, so the label belongs to its list', () => {
      const above = pxOf({ classes: PANE_RHYTHM.sessionList.listGap, prefix: 'gap' });
      const below = pxOf({ classes: PANE_RHYTHM.sessionList.labelGap, prefix: 'gap' });
      expect(above).toBe(12);
      expect(below).toBe(4);
      expect(PANE_RHYTHM.navRail.groupGap).toBe('gap-4');
    });

    it('opens the column on the frame first row: the sheet edge, then the 40px row of every page', () => {
      expect(PANE_RHYTHM.navRail.edge).toBe('pt-px');
      expect(PANE_RHYTHM.firstRow).toBe(`h-10 ${PANE_RHYTHM.headerInset}`);
    });

    it('aligns the door marks and the row marks on one trailing column', () => {
      expect(PANE_RHYTHM.navRail.mark).toContain('size-4');
      expect(PANE_RHYTHM.navRail.action).toContain('right-8');
    });

    it('gives the view menu a 28px target, as tall as a door and a row', () => {
      expect(PANE_RHYTHM.sessionList.menuTrigger).toBe('size-7');
      expect(PANE_RHYTHM.navRail.door).toContain('h-7');
    });
  });
});
