import { describe, expect, it } from 'vitest';
import { dropQuietIdsOf, type DropQuietItem } from '../dropRoom/dropQuietIdsOf';

const itemAt = (id: string, x: number, ownerId: string | null = null): DropQuietItem => ({
  id,
  ownerId,
  rect: { x, y: 0, width: 3, height: 100 },
});

const MANY = [
  itemAt('a', 0, 'one'),
  itemAt('b', 100, 'one'),
  itemAt('c', 600, 'two'),
  itemAt('d', 1200, 'three'),
];

describe('the quiet bars of a drag', () => {
  it('shows all of them from the lift when there are three or fewer', () => {
    const ids = dropQuietIdsOf({
      items: MANY.slice(0, 3),
      pointer: { x: 5000, y: 5000 },
      ownerId: null,
      hoverId: null,
    });

    expect([...ids]).toEqual(['a', 'b', 'c']);
  });

  it('shows only the bars near the pointer when there are more', () => {
    const ids = dropQuietIdsOf({
      items: MANY,
      pointer: { x: 650, y: 50 },
      ownerId: null,
      hoverId: null,
    });

    expect([...ids]).toEqual(['c']);
  });

  it('shows every bar of the panel under the pointer, far or not', () => {
    const ids = dropQuietIdsOf({
      items: MANY,
      pointer: { x: 1000, y: 50 },
      ownerId: 'one',
      hoverId: null,
    });

    expect(new Set(ids)).toEqual(new Set(['a', 'b']));
  });

  it('shows at most four, the nearest first', () => {
    const items = Array.from({ length: 8 }, (_, index) => itemAt(`n${index}`, index * 10, 'one'));
    const ids = dropQuietIdsOf({
      items,
      pointer: { x: 0, y: 50 },
      ownerId: 'one',
      hoverId: null,
    });

    expect([...ids]).toEqual(['n0', 'n1', 'n2', 'n3']);
  });

  it('shows all of them for a keyboard lift, which has no pointer', () => {
    const ids = dropQuietIdsOf({ items: MANY, pointer: null, ownerId: null, hoverId: null });

    expect(ids.size).toBe(4);
  });

  it('leaves the hovered bar to the armed mark', () => {
    const ids = dropQuietIdsOf({
      items: MANY,
      pointer: { x: 650, y: 50 },
      ownerId: null,
      hoverId: 'c',
    });

    expect(ids.has('c')).toBe(false);
  });
});
