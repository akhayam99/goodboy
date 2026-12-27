import { describe, expect, it } from 'vitest';
import {
  CAL_LANE_MIN_PX,
  CAL_LINE_BESIDE_PX,
  CAL_LINE_BESIDE_WIDE_PX,
  CAL_MORE_GAP_PX,
  CAL_MORE_NARROW_PX,
  CAL_MORE_WIDE_PX,
  CAL_STACK_DROP_PX,
  CAL_STACK_OFFSET_NARROW_PX,
  CAL_STACK_OFFSET_PX,
} from '../../calendarGeometry';
import { blockLayoutOf, laneBoxOf, moreChipLeftOf } from './blockLayoutOf';
import type { WeekGridBlock, WeekGridLine } from './types';

type BlockParams = {
  readonly key: string;
  readonly start: number;
  readonly end: number;
};

const blockOf = ({ key, start, end }: BlockParams): WeekGridBlock => ({
  key,
  title: key,
  startMinute: start,
  endMinute: end,
  timeLabel: '',
  color: 'var(--color-identity-1)',
  ariaLabel: key,
});

const COLUMN = 172;
const WIDE_DAY = 880;

describe('blockLayoutOf in lanes', () => {
  it('gives a lone block the whole column', () => {
    const layout = blockLayoutOf({
      blocks: [blockOf({ key: 'a', start: 540, end: 600 })],
      columnWidth: COLUMN,
      lanesMax: 4,
      overlap: 'lanes',
    });

    expect(layout.placed.get('a')).toMatchObject({ left: 2, width: COLUMN - 4, lane: 0 });
    expect(layout.more).toEqual([]);
  });

  it('puts overlapping blocks side by side in lanes of at least 240 px', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 660 }),
        blockOf({ key: 'b', start: 570, end: 630 }),
      ],
      columnWidth: WIDE_DAY,
      lanesMax: 4,
      overlap: 'lanes',
    });

    const first = layout.placed.get('a');
    const second = layout.placed.get('b');
    expect(first?.width).toBe(second?.width);
    expect(first?.width).toBeGreaterThanOrEqual(CAL_LANE_MIN_PX);
    expect((first?.left ?? 0) + (first?.width ?? 0)).toBeLessThan(second?.left ?? 0);
    expect(layout.more).toEqual([]);
  });

  it('shows the lanes that fit and one chip for the rest when a lane would be under 240 px', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 660 }),
        blockOf({ key: 'b', start: 630, end: 690 }),
        blockOf({ key: 'c', start: 645, end: 675 }),
      ],
      columnWidth: 2 * CAL_LANE_MIN_PX,
      lanesMax: 4,
      overlap: 'lanes',
    });

    expect([...layout.placed.keys()]).toEqual(['a']);
    expect(layout.more).toHaveLength(1);
    expect(layout.more[0]).toMatchObject({ keys: ['a', 'b', 'c'], hiddenCount: 2 });
    expect(layout.placed.get('a')).toMatchObject({ lane: 0, lanes: 1, hasMore: true });
  });

  it('caps the lanes at the limit the caller gives', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 840, end: 900 }),
        blockOf({ key: 'b', start: 840, end: 900 }),
        blockOf({ key: 'c', start: 845, end: 900 }),
        blockOf({ key: 'd', start: 845, end: 900 }),
      ],
      columnWidth: 2000,
      lanesMax: 2,
      overlap: 'lanes',
    });

    expect(layout.placed.size).toBe(2);
    expect(layout.more[0]?.hiddenCount).toBe(2);
  });

  it('lands each box on the same pixels the model gives, at any column width', () => {
    const blocks = [
      blockOf({ key: 'a', start: 540, end: 660 }),
      blockOf({ key: 'b', start: 570, end: 630 }),
    ];
    for (const column of [520, 611.3, 880]) {
      const layout = blockLayoutOf({ blocks, columnWidth: column, lanesMax: 4, overlap: 'lanes' });
      for (const place of layout.placed.values()) {
        const box = laneBoxOf({
          overlap: 'lanes',
          lane: place.lane,
          lanes: place.lanes,
          reservePx: place.reservePx,
          isNarrow: place.isNarrow,
        });
        const width = /^calc\(\(100% - (\d+)px\) \/ (\d+)\)$/.exec(box.width);
        const [, reserved, lanes] = (width ?? []).map(Number);
        expect((column - (reserved ?? 0)) / (lanes ?? 1)).toBeCloseTo(place.width, 6);
      }
    }
  });
});

describe('blockLayoutOf in a stack', () => {
  it('stacks the second block 16 px to the right, both ending on the same edge', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 660 }),
        blockOf({ key: 'b', start: 600, end: 660 }),
      ],
      columnWidth: COLUMN,
      lanesMax: 2,
      overlap: 'stack',
    });

    const first = layout.placed.get('a');
    const second = layout.placed.get('b');
    expect(first).toMatchObject({ left: 2, width: COLUMN - 4, lane: 0 });
    expect(second?.left).toBe(2 + CAL_STACK_OFFSET_PX);
    expect((second?.left ?? 0) + (second?.width ?? 0)).toBe(
      (first?.left ?? 0) + (first?.width ?? 0),
    );
    expect((second?.width ?? 0) / (first?.width ?? 1)).toBeGreaterThanOrEqual(0.7);
    expect(layout.more).toEqual([]);
  });

  it('uses the 6 px offset in a narrow column', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 660 }),
        blockOf({ key: 'b', start: 600, end: 660 }),
      ],
      columnWidth: 118,
      lanesMax: 2,
      overlap: 'stack',
    });

    expect(layout.placed.get('b')?.left).toBe(2 + CAL_STACK_OFFSET_NARROW_PX);
  });

  it('drops the second block so the title of the first stays whole', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 660 }),
        blockOf({ key: 'b', start: 605, end: 660 }),
        blockOf({ key: 'c', start: 640, end: 700 }),
      ],
      columnWidth: COLUMN,
      lanesMax: 2,
      overlap: 'stack',
    });

    const drop = layout.placed.get('b')?.dropPx ?? 0;
    expect(drop).toBeCloseTo(CAL_STACK_DROP_PX - (5 / 60) * 64, 6);
    expect(layout.placed.get('a')?.dropPx).toBe(0);
  });

  it('tells a covered block how much room its label has above the one on top', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 720 }),
        blockOf({ key: 'b', start: 660, end: 720 }),
        blockOf({ key: 'c', start: 780, end: 840 }),
        blockOf({ key: 'd', start: 785, end: 800 }),
      ],
      columnWidth: COLUMN,
      lanesMax: 2,
      overlap: 'stack',
    });

    expect(layout.placed.get('a')?.clearPx).toBe(64);
    expect(layout.placed.get('b')?.clearPx).toBeNull();
    expect(layout.placed.get('c')?.clearPx).toBe(CAL_STACK_DROP_PX);
  });

  it('keeps two blocks and attaches one chip for the others, listing every block of the pile', () => {
    const layout = blockLayoutOf({
      blocks: [
        { ...blockOf({ key: 'a', start: 600, end: 660 }), title: 'Acme sync', timeLabel: '10:00' },
        { ...blockOf({ key: 'b', start: 600, end: 660 }), title: 'Harborline', timeLabel: '10:00' },
        { ...blockOf({ key: 'c', start: 600, end: 660 }), title: 'Cascadia', timeLabel: '10:00' },
        { ...blockOf({ key: 'd', start: 600, end: 660 }), title: 'Northwind', timeLabel: '10:00' },
      ],
      columnWidth: COLUMN,
      lanesMax: 2,
      overlap: 'stack',
    });

    expect([...layout.placed.keys()]).toEqual(['a', 'b']);
    expect(layout.more).toHaveLength(1);
    expect(layout.more[0]).toMatchObject({
      keys: ['a', 'b', 'c', 'd'],
      hiddenCount: 2,
      startMinute: 600,
      label: 'Cascadia 10:00 and Northwind 10:00',
    });
    expect(layout.placed.get('a')).toMatchObject({ hasMore: true });
    const first = layout.placed.get('a');
    expect((first?.left ?? 0) + (first?.width ?? 0)).toBeLessThan(
      COLUMN - 2 - CAL_MORE_WIDE_PX + 0.001,
    );
  });

  it('sits the chip at the right edge, 26 px wide and 20 px wide in a narrow column', () => {
    expect(moreChipLeftOf({ isNarrow: false })).toBe(`calc(100% - ${2 + CAL_MORE_WIDE_PX}px)`);
    expect(moreChipLeftOf({ isNarrow: true })).toBe(`calc(100% - ${2 + CAL_MORE_NARROW_PX}px)`);
  });

  it('never gives a band a lane and labels it only where no meeting covers it', () => {
    const layout = blockLayoutOf({
      blocks: [
        { ...blockOf({ key: 'covered', start: 540, end: 660 }), isBand: true },
        { ...blockOf({ key: 'open', start: 840, end: 900 }), isBand: true },
        blockOf({ key: 'a', start: 600, end: 630 }),
      ],
      columnWidth: 300,
      lanesMax: 2,
      overlap: 'stack',
    });

    expect(layout.placed.get('covered')).toMatchObject({ lane: 0, lanes: 1 });
    expect(layout.placed.get('covered')?.hasLabel).toBe(false);
    expect(layout.placed.get('open')?.hasLabel).toBe(true);
  });

  it('puts a block that starts when another ends on the full width', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 600, end: 660 }),
      ],
      columnWidth: COLUMN,
      lanesMax: 2,
      overlap: 'stack',
    });

    expect(layout.placed.get('a')?.width).toBe(COLUMN - 4);
    expect(layout.placed.get('b')?.width).toBe(COLUMN - 4);
  });
});

type LineParams = {
  readonly key: string;
  readonly minute: number;
};

const lineOf = ({ key, minute }: LineParams): WeekGridLine => ({
  key,
  title: key,
  minute,
  tooltip: key,
  ariaLabel: key,
});

describe('a reminder line in a day', () => {
  it('takes the whole column where no meeting is', () => {
    const layout = blockLayoutOf({
      blocks: [blockOf({ key: 'a', start: 600, end: 660 })],
      lines: [lineOf({ key: 'before', minute: 578 }), lineOf({ key: 'after', minute: 660 })],
      columnWidth: COLUMN,
      lanesMax: 2,
      overlap: 'stack',
    });

    expect(layout.lines.map(({ widthPx, dropPx }) => [widthPx, dropPx])).toEqual([
      [null, 0],
      [null, 0],
    ]);
    expect(layout.placed.get('a')?.width).toBe(COLUMN - 4);
  });

  it.each([
    ['a week column', COLUMN, CAL_LINE_BESIDE_PX],
    ['a day column', WIDE_DAY, CAL_LINE_BESIDE_WIDE_PX],
  ])('stands beside a meeting in %s, which makes room for it', (_, columnWidth, beside) => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 660 }),
        { ...blockOf({ key: 'focus', start: 560, end: 700 }), isBand: true },
      ],
      lines: [lineOf({ key: 'call', minute: 630 })],
      columnWidth,
      lanesMax: 2,
      overlap: 'stack',
    });

    expect(layout.lines[0]?.widthPx).toBe(beside);
    for (const key of ['a', 'focus']) {
      const place = layout.placed.get(key);
      expect((place?.left ?? 0) + (place?.width ?? 0)).toBe(
        columnWidth - 2 - beside - CAL_MORE_GAP_PX,
      );
    }
  });

  it('never pushes a meeting into the chip, and stands under the chip', () => {
    const blocks = [
      blockOf({ key: 'a', start: 600, end: 660 }),
      blockOf({ key: 'b', start: 600, end: 660 }),
      blockOf({ key: 'c', start: 600, end: 660 }),
    ];
    const fit = { columnWidth: COLUMN, lanesMax: 2, overlap: 'stack' } as const;
    const lines = [lineOf({ key: 'one', minute: 600 }), lineOf({ key: 'two', minute: 621 })];
    const layout = blockLayoutOf({ blocks, lines, ...fit });

    expect([...layout.placed.keys()]).toEqual([...blockLayoutOf({ blocks, ...fit }).placed.keys()]);
    const tops = layout.lines.map(({ line, dropPx }) => ((line.minute - 600) / 60) * 64 + dropPx);
    expect(tops[0]).toBeCloseTo(22, 6);
    expect(tops[1]).toBeCloseTo(46, 6);
  });
});
