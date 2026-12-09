import { describe, expect, it } from 'vitest';
import { CAL_LANE_MIN_PX, CAL_MORE_PX } from '../../calendarGeometry';
import { MORE_CHIP_LEFT, blockLayoutOf, laneBoxOf } from './blockLayoutOf';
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
      lanesMax: 4,
    });

    expect(layout.placed.get('a')).toMatchObject({ left: 2, width: COLUMN - 4, lane: 0 });
    expect(layout.more).toEqual([]);
  });

  it('never gives a band a lane, so two meetings keep sharing the width over it', () => {
    const layout = blockLayoutOf({
      blocks: [
        { ...blockOf({ key: 'busy', start: 540, end: 720 }), isBand: true },
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 540, end: 600 }),
      ],
      columnWidth: 300,
      lanesMax: 2,
    });

    expect(layout.placed.get('busy')).toMatchObject({ left: 2, width: 296, lane: 0, lanes: 1 });
    expect(layout.placed.get('a')).toMatchObject({ lane: 0, lanes: 2 });
    expect(layout.placed.get('b')).toMatchObject({ lane: 1, lanes: 2 });
    expect(layout.placed.get('a')?.width).toBe(layout.placed.get('b')?.width);
    expect(layout.more).toEqual([]);
  });

  it('labels a band only where no meeting covers it', () => {
    const layout = blockLayoutOf({
      blocks: [
        { ...blockOf({ key: 'covered', start: 540, end: 660 }), isBand: true },
        { ...blockOf({ key: 'open', start: 840, end: 900 }), isBand: true },
        blockOf({ key: 'a', start: 600, end: 630 }),
      ],
      columnWidth: 300,
      lanesMax: 2,
    });

    expect(layout.placed.get('covered')?.hasLabel).toBe(false);
    expect(layout.placed.get('open')?.hasLabel).toBe(true);
  });

  it('names the hidden meeting and its time in the labels of the count chip', () => {
    const layout = blockLayoutOf({
      blocks: [
        { ...blockOf({ key: 'a', start: 540, end: 600 }), title: 'Acme sync', timeLabel: '09:00' },
        { ...blockOf({ key: 'b', start: 540, end: 600 }), title: 'Harborline', timeLabel: '09:00' },
        { ...blockOf({ key: 'c', start: 540, end: 600 }), title: 'Cascadia', timeLabel: '09:00' },
      ],
      columnWidth: 300,
      lanesMax: 2,
    });

    expect(layout.more).toHaveLength(1);
    expect(layout.more[0]?.keys).toEqual(['c']);
    expect(layout.more[0]?.label).toBe('Cascadia 09:00');
  });

  it('puts overlapping blocks side by side in equal lanes that never touch', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 660 }),
        blockOf({ key: 'b', start: 570, end: 630 }),
      ],
      columnWidth: 300,
      lanesMax: 4,
    });

    const first = layout.placed.get('a');
    const second = layout.placed.get('b');
    expect(first?.width).toBe(second?.width);
    expect((first?.left ?? 0) + (first?.width ?? 0)).toBeLessThan(second?.left ?? 0);
    expect((second?.left ?? 0) + (second?.width ?? 0)).toBeLessThanOrEqual(300 - 2);
    expect(layout.more).toEqual([]);
  });

  it('shows all three of a chain when each lane stays at the minimum or more', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 660 }),
        blockOf({ key: 'b', start: 630, end: 690 }),
        blockOf({ key: 'c', start: 645, end: 675 }),
      ],
      columnWidth: 3 * CAL_LANE_MIN_PX + 4 + 4,
      lanesMax: 4,
    });

    expect(layout.placed.size).toBe(3);
    expect(layout.more).toEqual([]);
    for (const place of layout.placed.values()) {
      expect(place.width).toBeGreaterThanOrEqual(CAL_LANE_MIN_PX);
    }
  });

  it('shows the lanes that fit and one chip for the rest when a lane would be too narrow', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 600, end: 660 }),
        blockOf({ key: 'b', start: 630, end: 690 }),
        blockOf({ key: 'c', start: 645, end: 675 }),
      ],
      columnWidth: 130,
      lanesMax: 4,
    });

    expect([...layout.placed.keys()]).toEqual(['a']);
    expect(layout.more).toHaveLength(1);
    expect(layout.more[0]?.keys).toEqual(['b', 'c']);
    expect(layout.more[0]?.startMinute).toBe(600);
    const only = layout.placed.get('a');
    expect(only).toMatchObject({ lane: 0, lanes: 1, hasMore: true });
    expect((only?.left ?? 0) + (only?.width ?? 0)).toBeLessThan(130 - 2 - CAL_MORE_PX);
  });

  it('writes each lane as a share of the column, so the box follows the column it sits in', () => {
    expect(laneBoxOf({ lane: 0, lanes: 1, hasMore: false })).toEqual({
      left: 'calc(2px + 0 * ((100% - 4px) / 1 + 2px))',
      width: 'calc((100% - 4px) / 1)',
    });
    expect(laneBoxOf({ lane: 1, lanes: 2, hasMore: false })).toEqual({
      left: 'calc(2px + 1 * ((100% - 6px) / 2 + 2px))',
      width: 'calc((100% - 6px) / 2)',
    });
    expect(laneBoxOf({ lane: 0, lanes: 1, hasMore: true }).width).toBe(
      `calc((100% - ${4 + CAL_MORE_PX + 2}px) / 1)`,
    );
    expect(MORE_CHIP_LEFT).toBe(`calc(100% - ${2 + CAL_MORE_PX}px)`);
  });

  it('lands each box on the same pixels the model gives, at any column width', () => {
    const blocks = [
      blockOf({ key: 'a', start: 540, end: 660 }),
      blockOf({ key: 'b', start: 570, end: 630 }),
      blockOf({ key: 'c', start: 575, end: 600 }),
    ];
    for (const column of [112, 138.3, 211, 300]) {
      const layout = blockLayoutOf({ blocks, columnWidth: column, lanesMax: 4 });
      for (const place of layout.placed.values()) {
        const box = laneBoxOf({ lane: place.lane, lanes: place.lanes, hasMore: place.hasMore });
        const width = /^calc\(\(100% - (\d+)px\) \/ (\d+)\)$/.exec(box.width);
        const left =
          /^calc\((\d+)px \+ (\d+) \* \(\(100% - (\d+)px\) \/ (\d+) \+ (\d+)px\)\)$/.exec(box.left);
        const [, reserved, lanes] = (width ?? []).map(Number);
        const [, pad, lane, leftReserved, leftLanes, gap] = (left ?? []).map(Number);
        expect((column - (reserved ?? 0)) / (lanes ?? 1)).toBeCloseTo(place.width, 6);
        expect(
          (pad ?? 0) +
            (lane ?? 0) * ((column - (leftReserved ?? 0)) / (leftLanes ?? 1) + (gap ?? 0)),
        ).toBeCloseTo(place.left, 6);
      }
    }
  });

  it('caps the lanes at the limit the caller gives', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 840, end: 900 }),
        blockOf({ key: 'b', start: 840, end: 900 }),
        blockOf({ key: 'c', start: 845, end: 900 }),
        blockOf({ key: 'd', start: 845, end: 900 }),
      ],
      columnWidth: 600,
      lanesMax: 2,
    });

    expect(layout.placed.size).toBe(2);
    expect(layout.more[0]?.keys).toEqual(['c', 'd']);
  });

  it('keeps one lane and a chip when the column is at the floor', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 840, end: 900 }),
        blockOf({ key: 'b', start: 840, end: 900 }),
      ],
      columnWidth: 112,
      lanesMax: 4,
    });

    expect(layout.placed.size).toBe(1);
    expect(layout.more[0]?.keys).toEqual(['b']);
  });

  it('lays each cluster of a day out on its own', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 550, end: 600 }),
        blockOf({ key: 'c', start: 840, end: 900 }),
      ],
      columnWidth: 300,
      lanesMax: 4,
    });

    expect(layout.placed.get('c')).toMatchObject({ left: 2, width: 296 });
    expect(layout.placed.get('a')?.width).toBeLessThan(296);
  });

  it('puts a block that starts when another ends on the full width', () => {
    const layout = blockLayoutOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 600, end: 660 }),
      ],
      columnWidth: COLUMN,
      lanesMax: 4,
    });

    expect(layout.placed.get('a')?.width).toBe(COLUMN - 4);
    expect(layout.placed.get('b')?.width).toBe(COLUMN - 4);
  });

  it('never draws a block narrower than a lane and never overlaps two in a lane row', () => {
    const narrow: Array<number> = [];
    const crossing: Array<number> = [];
    for (let columnWidth = 112; columnWidth <= 400; columnWidth += 8) {
      const blocks = ['a', 'b', 'c', 'd', 'e', 'f', 'g'].map((key, index) =>
        blockOf({ key, start: 600 + Math.floor(index / 2) * 30 + (index % 2) * 3, end: 780 }),
      );
      const layout = blockLayoutOf({ blocks, columnWidth, lanesMax: 4 });
      const places = [...layout.placed.values()].sort((first, second) => first.left - second.left);
      for (const place of places) {
        if (place.width < CAL_LANE_MIN_PX - 0.001) {
          narrow.push(columnWidth);
        }
      }
      places.slice(1).forEach((place, index) => {
        const before = places[index];
        if (before !== undefined && before.left + before.width > place.left) {
          crossing.push(columnWidth);
        }
      });
    }

    expect(narrow).toEqual([]);
    expect(crossing).toEqual([]);
  });
});
