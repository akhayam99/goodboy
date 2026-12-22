import { afterEach, describe, expect, it } from 'vitest';
import { dockFollowRoomsOf } from '../dockFollowRoomsOf';
import { dockFrameProbe } from '../dockFrameProbe';
import type { DockGridColumnBox } from '../dockGridColumnBox';
import { dockGridSpanOf } from '../dockGridSpanOf';

type ColumnParams = {
  readonly key: string;
  readonly width?: number;
};

const column = ({ key, width = 400 }: ColumnParams): DockGridColumnBox => ({
  width,
  dragMax: 600,
  panes: [{ key, weight: 1 }],
});

const NOW = [column({ key: 'terminal' }), column({ key: 'browser' })];

const GRID = { x: 600, y: 40, width: dockGridSpanOf({ columns: NOW }), height: 500 };

let unpublish: (() => void) | null = null;

afterEach(() => {
  unpublish?.();
  unpublish = null;
});

describe('dockFollowRoomsOf', () => {
  it('has no room to make when the dock stays as it is', () => {
    unpublish = dockFrameProbe.publish({
      probe: () => ({
        grid: GRID,
        now: { boxes: NOW, mode: 'push' },
        next: { boxes: NOW, mode: 'push' },
      }),
    });

    expect(dockFollowRoomsOf({ pageMinWidth: 700 })).toEqual([]);
  });

  it('moves the panes the next stage would narrow, anchored on the right edge', () => {
    const narrow = [column({ key: 'terminal' }), column({ key: 'browser', width: 300 })];
    unpublish = dockFrameProbe.publish({
      probe: () => ({
        grid: GRID,
        now: { boxes: NOW, mode: 'push' },
        next: { boxes: narrow, mode: 'push' },
      }),
    });

    const rooms = dockFollowRoomsOf({ pageMinWidth: 900 });

    expect(rooms.map((room) => room.id)).toEqual(['dock:terminal', 'dock:browser']);
    expect(rooms[1]?.to.width).toBe(300);
    expect((rooms[1]?.to.x ?? 0) + (rooms[1]?.to.width ?? 0)).toBe(GRID.x + GRID.width);
  });

  it('has no room to make with no dock', () => {
    expect(dockFollowRoomsOf({ pageMinWidth: 900 })).toEqual([]);
  });
});
