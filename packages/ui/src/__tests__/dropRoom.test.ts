import { describe, expect, it } from 'vitest';
import { dropRoomOf } from '../dropRoom/dropRoomOf';
import { dropSlotLabelOf } from '../dropRoom/dropSlotLabelOf';
import type { PaneSide } from '../pane/paneTree';
import { dropSlotRectOf } from '../dropRoom/dropSlotRectOf';
import { DROP_SLOT } from '../dropRoom/dropSlotSpec';

const BOUNDS = { x: 100, y: 50, width: 600, height: 400 };

describe('dropSlotRectOf', () => {
  it('sits at the left edge, inset, centred along the edge', () => {
    expect(dropSlotRectOf({ bounds: BOUNDS, side: 'left' })).toEqual({
      x: 100 + DROP_SLOT.inset,
      y: 50 + (400 - DROP_SLOT.height) / 2,
      width: DROP_SLOT.width,
      height: DROP_SLOT.height,
    });
  });

  it('sits at the right edge, inset', () => {
    const rect = dropSlotRectOf({ bounds: BOUNDS, side: 'right' });
    expect(rect.x + rect.width).toBe(700 - DROP_SLOT.inset);
    expect(rect.y).toBe(50 + (400 - DROP_SLOT.height) / 2);
  });

  it('sits at the top and the bottom edge, centred across', () => {
    const top = dropSlotRectOf({ bounds: BOUNDS, side: 'top' });
    const bottom = dropSlotRectOf({ bounds: BOUNDS, side: 'bottom' });
    expect(top.y).toBe(50 + DROP_SLOT.inset);
    expect(bottom.y + bottom.height).toBe(450 - DROP_SLOT.inset);
    expect(top.x).toBe(100 + (600 - DROP_SLOT.width) / 2);
    expect(bottom.x).toBe(top.x);
  });

  it('centres in the bounds with no side', () => {
    const rect = dropSlotRectOf({ bounds: BOUNDS, side: null });
    expect(rect.x + rect.width / 2).toBe(400);
    expect(rect.y + rect.height / 2).toBe(250);
  });

  it('shrinks to fit a small bounds and never goes negative', () => {
    const rect = dropSlotRectOf({ bounds: { x: 0, y: 0, width: 40, height: 20 }, side: 'left' });
    expect(rect.width).toBe(8);
    expect(rect.height).toBe(0);
  });
});

describe('dropSlotLabelOf', () => {
  it('names the four sides and the swap', () => {
    const sides: ReadonlyArray<PaneSide | null> = ['left', 'right', 'top', 'bottom', null];
    expect(sides.map((side) => dropSlotLabelOf({ side }))).toEqual([
      'Left',
      'Right',
      'Top',
      'Bottom',
      'Swap',
    ]);
  });
});

describe('dropRoomOf', () => {
  const cells = [
    { id: 'a', rect: { x: 0, y: 0, width: 400, height: 300 } },
    { id: 'b', rect: { x: 408, y: 0, width: 400, height: 300 } },
  ];

  it('moves a cell aside and narrows it for a landing on its left', () => {
    const rooms = dropRoomOf({
      cells,
      landing: { x: 0, y: 0, width: 200, height: 300 },
      side: 'left',
    });
    expect(rooms).toEqual([
      { id: 'a', from: cells[0]?.rect, to: { x: 200, y: 0, width: 200, height: 300 } },
    ]);
  });

  it('narrows a cell for a landing on its right', () => {
    const rooms = dropRoomOf({
      cells,
      landing: { x: 200, y: 0, width: 200, height: 300 },
      side: 'right',
    });
    expect(rooms[0]?.to).toEqual({ x: 0, y: 0, width: 200, height: 300 });
  });

  it('shortens a cell for a landing on top and on the bottom', () => {
    const top = dropRoomOf({
      cells,
      landing: { x: 408, y: 0, width: 400, height: 150 },
      side: 'top',
    });
    const bottom = dropRoomOf({
      cells,
      landing: { x: 408, y: 150, width: 400, height: 150 },
      side: 'bottom',
    });
    expect(top).toEqual([
      { id: 'b', from: cells[1]?.rect, to: { x: 408, y: 150, width: 400, height: 150 } },
    ]);
    expect(bottom[0]?.to).toEqual({ x: 408, y: 0, width: 400, height: 150 });
  });

  it('leaves a cell alone when the landing is not over it or would cover it whole', () => {
    expect(
      dropRoomOf({ cells, landing: { x: 900, y: 0, width: 100, height: 300 }, side: 'right' }),
    ).toEqual([]);
    expect(
      dropRoomOf({ cells, landing: { x: 0, y: 0, width: 400, height: 300 }, side: 'left' }),
    ).toEqual([]);
  });
});
