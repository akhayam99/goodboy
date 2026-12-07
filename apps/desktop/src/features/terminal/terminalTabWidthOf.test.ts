import { describe, expect, it } from 'vitest';
import { terminalTabWidthOf } from './terminalTabWidthOf';

const FLOOR_PX = 64;
const NATURAL_PX = 160;
const HEADS = [240, 480, 900] as const;
const COUNTS = [1, 4, 8, 20] as const;
const CASES = HEADS.flatMap((head) => COUNTS.map((count) => ({ head, count })));

type StripParams = {
  readonly width: number;
  readonly count: number;
};

const stripOf = ({ width, count }: StripParams): number => 4 + width * count + 2 * (count - 1) + 28;

describe('the width of a terminal tab in the dock head', () => {
  it.each(CASES)(
    'stays between the floor and its natural width at $head px with $count shells',
    ({ head, count }) => {
      const width = terminalTabWidthOf({ head, count });

      expect(width).toBeGreaterThanOrEqual(FLOOR_PX);
      expect(width).toBeLessThanOrEqual(NATURAL_PX);
    },
  );

  it.each(CASES)(
    'fits the head at $head px with $count shells unless every tab sits at the floor',
    ({ head, count }) => {
      const width = terminalTabWidthOf({ head, count });

      expect(width === FLOOR_PX || stripOf({ width, count }) <= head).toBe(true);
    },
  );

  it('shrinks every tab evenly as shells are added', () => {
    expect(terminalTabWidthOf({ head: 480, count: 1 })).toBe(NATURAL_PX);
    expect(terminalTabWidthOf({ head: 480, count: 4 })).toBe(110);
    expect(terminalTabWidthOf({ head: 480, count: 8 })).toBe(FLOOR_PX);
    expect(terminalTabWidthOf({ head: 900, count: 8 })).toBe(106);
  });

  it('holds the floor with 20 shells in a narrow head', () => {
    expect(terminalTabWidthOf({ head: 240, count: 20 })).toBe(FLOOR_PX);
  });
});
