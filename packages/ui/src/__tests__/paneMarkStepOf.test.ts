import { describe, expect, it } from 'vitest';
import { paneMarkStepOf } from '../pane/paneMarkStepOf';
import type { PaneMark } from '../pane/paneMarksOf';

const markOf = (id: string, x: number, y: number): PaneMark => ({
  id,
  zone: { kind: 'swap', targetId: id, rect: { x, y, width: 0, height: 0 } },
  bar: { x, y, width: 0, height: 0 },
  isSeam: false,
});

const MARKS = [markOf('west', 0, 100), markOf('east', 200, 100), markOf('north', 100, 0)];
const ORIGIN = { x: 100, y: 100 };

describe('stepping between marks', () => {
  it('goes to the nearest mark in the arrow direction', () => {
    const step = (direction: 'left' | 'right' | 'up' | 'down') =>
      paneMarkStepOf({ marks: MARKS, fromId: null, origin: ORIGIN, direction });

    expect(step('left')).toBe('west');
    expect(step('right')).toBe('east');
    expect(step('up')).toBe('north');
    expect(step('down')).toBeNull();
  });

  it('steps from the armed mark, not from the start', () => {
    expect(
      paneMarkStepOf({ marks: MARKS, fromId: 'west', origin: ORIGIN, direction: 'right' }),
    ).toBe('east');
  });

  it('walks in order with next and previous and wraps', () => {
    const step = (fromId: string | null, direction: 'next' | 'previous') =>
      paneMarkStepOf({ marks: MARKS, fromId, origin: ORIGIN, direction });

    expect(step(null, 'next')).toBe('west');
    expect(step(null, 'previous')).toBe('north');
    expect(step('north', 'next')).toBe('west');
    expect(step('west', 'previous')).toBe('north');
  });
});
