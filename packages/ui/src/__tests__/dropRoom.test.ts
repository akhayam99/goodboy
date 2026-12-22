import { describe, expect, it } from 'vitest';
import { dropEdgeBandOf } from '../dropRoom/dropEdgeBandOf';
import { dropEdgeBarOf } from '../dropRoom/dropEdgeBarOf';

const BOUNDS = { x: 100, y: 50, width: 600, height: 400 };

describe('dropEdgeBandOf', () => {
  it('sits at the left edge, inset, centred along the edge', () => {
    expect(dropEdgeBandOf({ bounds: BOUNDS, side: 'left' })).toEqual({
      x: 100 + 16,
      y: 50 + (400 - 56) / 2,
      width: 120,
      height: 56,
    });
  });

  it('sits at the right edge, inset', () => {
    const rect = dropEdgeBandOf({ bounds: BOUNDS, side: 'right' });
    expect(rect.x + rect.width).toBe(700 - 16);
    expect(rect.y).toBe(50 + (400 - 56) / 2);
  });

  it('sits at the top and the bottom edge, centred across', () => {
    const top = dropEdgeBandOf({ bounds: BOUNDS, side: 'top' });
    const bottom = dropEdgeBandOf({ bounds: BOUNDS, side: 'bottom' });
    expect(top.y).toBe(50 + 16);
    expect(bottom.y + bottom.height).toBe(450 - 16);
    expect(top.x).toBe(100 + (600 - 120) / 2);
    expect(bottom.x).toBe(top.x);
  });

  it('centres in the bounds with no side', () => {
    const rect = dropEdgeBandOf({ bounds: BOUNDS, side: null });
    expect(rect.x + rect.width / 2).toBe(400);
    expect(rect.y + rect.height / 2).toBe(250);
  });

  it('shrinks to fit a small bounds and never goes negative', () => {
    const rect = dropEdgeBandOf({ bounds: { x: 0, y: 0, width: 40, height: 20 }, side: 'left' });
    expect(rect.width).toBe(8);
    expect(rect.height).toBe(0);
  });
});

describe('dropEdgeBarOf', () => {
  it('draws a 3 px bar, 4 px inside the edge, 12 px short of each end', () => {
    expect(dropEdgeBarOf({ bounds: BOUNDS, side: 'left' })).toEqual({
      x: 104,
      y: 50 + (400 - 240) / 2,
      width: 3,
      height: 240,
    });
    const bottom = dropEdgeBarOf({
      bounds: { x: 0, y: 0, width: 100, height: 80 },
      side: 'bottom',
    });
    expect(bottom).toEqual({ x: 12, y: 73, width: 76, height: 3 });
  });

  it('never goes negative on a small bounds', () => {
    const bar = dropEdgeBarOf({ bounds: { x: 0, y: 0, width: 20, height: 20 }, side: 'right' });
    expect(bar.height).toBe(0);
  });
});
