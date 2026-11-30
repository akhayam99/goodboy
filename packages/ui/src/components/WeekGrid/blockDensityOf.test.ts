import { describe, expect, it } from 'vitest';
import { CAL_BLOCK_MIN_PX, CAL_HOUR_PX } from '../../calendarGeometry';
import { BLOCK_STACK_MIN_PX, BLOCK_TALL_MIN_PX, blockDensityOf } from './blockDensityOf';

const HOUR_MINUTES = 60;

type HeightParams = {
  readonly minutes: number;
};

const heightOf = ({ minutes }: HeightParams): number =>
  Math.max((minutes / HOUR_MINUTES) * CAL_HOUR_PX - 1, CAL_BLOCK_MIN_PX);

describe('blockDensityOf', () => {
  it('keeps the title and the time on one row for a block of 30 minutes or less', () => {
    expect(blockDensityOf({ heightPx: heightOf({ minutes: 15 }) })).toBe('row');
    expect(blockDensityOf({ heightPx: heightOf({ minutes: 30 }) })).toBe('row');
    expect(blockDensityOf({ heightPx: heightOf({ minutes: 45 }) })).toBe('row');
  });

  it('stacks one title line over the time for a block of one hour', () => {
    expect(blockDensityOf({ heightPx: heightOf({ minutes: 60 }) })).toBe('stack');
  });

  it('gives a two line title to a block that has the room for it', () => {
    expect(blockDensityOf({ heightPx: heightOf({ minutes: 90 }) })).toBe('tall');
    expect(blockDensityOf({ heightPx: heightOf({ minutes: 180 }) })).toBe('tall');
  });

  it('switches exactly at the two floors', () => {
    expect(blockDensityOf({ heightPx: BLOCK_STACK_MIN_PX - 1 })).toBe('row');
    expect(blockDensityOf({ heightPx: BLOCK_STACK_MIN_PX })).toBe('stack');
    expect(blockDensityOf({ heightPx: BLOCK_TALL_MIN_PX - 1 })).toBe('stack');
    expect(blockDensityOf({ heightPx: BLOCK_TALL_MIN_PX })).toBe('tall');
  });
});
