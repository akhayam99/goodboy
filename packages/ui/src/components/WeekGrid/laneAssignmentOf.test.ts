import { describe, expect, it } from 'vitest';
import { laneAssignmentOf } from './laneAssignmentOf';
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

type LaneParams = {
  readonly blocks: ReadonlyArray<BlockParams>;
};

const lanesByKey = ({ blocks }: LaneParams): Record<string, number> =>
  Object.fromEntries(
    laneAssignmentOf({ blocks: blocks.map(blockOf) }).flatMap((cluster) =>
      cluster.members.map((member) => [member.key, member.lane]),
    ),
  );

describe('laneAssignmentOf', () => {
  it('returns nothing for an empty day', () => {
    expect(laneAssignmentOf({ blocks: [] })).toEqual([]);
  });

  it('keeps events that never overlap in one lane, each its own cluster', () => {
    const clusters = laneAssignmentOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 660, end: 720 }),
      ],
    });

    expect(clusters.map((cluster) => cluster.laneCount)).toEqual([1, 1]);
    expect(clusters.flatMap((cluster) => cluster.members.map((member) => member.lane))).toEqual([
      0, 0,
    ]);
  });

  it('puts two overlapping events in two lanes', () => {
    expect(
      lanesByKey({
        blocks: [
          { key: 'a', start: 540, end: 600 },
          { key: 'b', start: 570, end: 630 },
        ],
      }),
    ).toEqual({ a: 0, b: 1 });
  });

  it('puts a chain of three that all overlap in three lanes', () => {
    const clusters = laneAssignmentOf({
      blocks: [
        blockOf({ key: 'onboarding', start: 600, end: 660 }),
        blockOf({ key: 'crit', start: 630, end: 690 }),
        blockOf({ key: 'one-on-one', start: 645, end: 675 }),
      ],
    });

    expect(clusters).toHaveLength(1);
    expect(clusters[0]?.laneCount).toBe(3);
    expect(clusters[0]?.members.map((member) => [member.key, member.lane])).toEqual([
      ['onboarding', 0],
      ['crit', 1],
      ['one-on-one', 2],
    ]);
  });

  it('reuses a lane once its event is over, inside one cluster', () => {
    expect(
      lanesByKey({
        blocks: [
          { key: 'long', start: 540, end: 720 },
          { key: 'early', start: 540, end: 600 },
          { key: 'late', start: 600, end: 660 },
        ],
      }),
    ).toEqual({ long: 0, early: 1, late: 1 });
  });

  it('keeps two separate clusters in one day apart, each with its own lane count', () => {
    const clusters = laneAssignmentOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 550, end: 600 }),
        blockOf({ key: 'c', start: 840, end: 900 }),
        blockOf({ key: 'd', start: 850, end: 900 }),
        blockOf({ key: 'e', start: 855, end: 900 }),
      ],
    });

    expect(clusters.map((cluster) => cluster.laneCount)).toEqual([2, 3]);
    expect(clusters.map((cluster) => cluster.startMinute)).toEqual([540, 840]);
  });

  it('does not overlap an event that ends exactly when the next one starts', () => {
    const clusters = laneAssignmentOf({
      blocks: [
        blockOf({ key: 'a', start: 540, end: 600 }),
        blockOf({ key: 'b', start: 600, end: 660 }),
      ],
    });

    expect(clusters).toHaveLength(2);
    expect(clusters.map((cluster) => cluster.laneCount)).toEqual([1, 1]);
  });

  it('counts a short event as tall as it is drawn, so a card never covers the next', () => {
    expect(
      lanesByKey({
        blocks: [
          { key: 'quick', start: 540, end: 550 },
          { key: 'next', start: 552, end: 600 },
        ],
      }),
    ).toEqual({ quick: 0, next: 1 });
  });

  it('puts the longer of two events that start together in the first lane', () => {
    expect(
      lanesByKey({
        blocks: [
          { key: 'short', start: 540, end: 570 },
          { key: 'long', start: 540, end: 660 },
        ],
      }),
    ).toEqual({ long: 0, short: 1 });
  });

  it('gives the same lanes whatever order the events arrive in', () => {
    const blocks = [
      { key: 'a', start: 600, end: 660 },
      { key: 'b', start: 630, end: 690 },
      { key: 'c', start: 645, end: 675 },
    ];

    expect(lanesByKey({ blocks: [...blocks].reverse() })).toEqual(lanesByKey({ blocks }));
  });
});
