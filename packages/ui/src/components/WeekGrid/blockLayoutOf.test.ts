import { describe, expect, it } from 'vitest';
import { CAL_LANE_MIN_PX, CAL_MORE_PX } from '../../calendarGeometry';
import { blockLayoutOf } from './blockLayoutOf';
import type { WeekGridBlock } from './types';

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

const COLUMN = 160;

describe('blockLayoutOf', () => {
  it('gives a lone block the whole column', () => {
    const layout = blockLayoutOf({
      blocks: [blockOf({ key: 'a', start: 540, end: 600 })],
      columnWidth: COLUMN,
      lanesMax: 2,
    });

    expect(layout.placed.get('a')).toMatchObject({ left: 2, width: COLUMN - 4, level: 0 });
    expect(layout.more).toEqual([]);
  });

  it('puts blocks that start together side by side', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 545, end: 600 }),
      ],
      columnWidth: 300,
      lanesMax: 2,
    });

    const first = layout.placed.get('a');
    const second = layout.placed.get('b');
    expect(first?.left).toBeLessThan(second?.left ?? 0);
    expect(first?.width).toBe(second?.width);
    expect(layout.more).toEqual([]);
  });

  it('cascades a block that starts later over the earlier one and keeps its start readable', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 660 }),
        blockOf({ key: 'b', start: 570, end: 630 }),
      ],
      columnWidth: COLUMN,
      lanesMax: 2,
    });

    const early = layout.placed.get('a');
    const late = layout.placed.get('b');
    expect(early?.level).toBe(0);
    expect(late?.level).toBe(1);
    expect(late?.left).toBeGreaterThan(early?.left ?? 0);
    expect(late?.width).toBeGreaterThanOrEqual(CAL_LANE_MIN_PX);
  });

  it('folds the blocks past the lane limit into one chip', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 840, end: 900 }),
        blockOf({ key: 'b', start: 840, end: 900 }),
        blockOf({ key: 'c', start: 845, end: 900 }),
        blockOf({ key: 'd', start: 845, end: 900 }),
      ],
      columnWidth: 240,
      lanesMax: 2,
    });

    expect(layout.placed.size).toBe(2);
    expect(layout.more).toHaveLength(1);
    expect(layout.more[0]?.keys).toEqual(['c', 'd']);
    expect(layout.more[0]?.left).toBe(240 - 2 - CAL_MORE_PX);
  });

  it('keeps one lane and a chip when the column is at the floor', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 840, end: 900 }),
        blockOf({ key: 'b', start: 840, end: 900 }),
      ],
      columnWidth: 112,
      lanesMax: 2,
    });

    expect(layout.placed.size).toBe(1);
    expect(layout.more[0]?.keys).toEqual(['b']);
  });

  it('never draws a block narrower than a lane, for any column from the floor up', () => {
    const narrow: Array<number> = [];
    for (let columnWidth = 112; columnWidth <= 400; columnWidth += 8) {
      const blocks = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((key, index) =>
        blockOf({ key, start: 600 + Math.floor(index / 2) * 30 + (index % 2) * 3, end: 780 }),
      );
      const layout = blockLayoutOf({ blocks, columnWidth, lanesMax: 4 });
      for (const place of layout.placed.values()) {
        if (place.width < CAL_LANE_MIN_PX - 1) {
          narrow.push(columnWidth);
        }
      }
    }

    expect(narrow).toEqual([]);
  });
});
