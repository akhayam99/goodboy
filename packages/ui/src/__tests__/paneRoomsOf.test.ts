import { describe, expect, it } from 'vitest';
import type { PaneDragView } from '../pane/paneDragStore';
import { paneRoomsOf } from '../pane/paneRoomsOf';

const LEFT = { x: 0, y: 0, width: 600, height: 400 };
const RIGHT = { x: 608, y: 0, width: 600, height: 400 };

const viewOf = (landing: PaneDragView['landing']): PaneDragView => ({
  id: 'c',
  title: 'Harborline refunds',
  x: 0,
  y: 0,
  cells: [
    { id: 'a', rect: LEFT },
    { id: 'b', rect: RIGHT },
  ],
  marks: [],
  zone: null,
  landing,
  isDropping: false,
  isKeyboard: false,
  label: null,
  sentence: null,
});

describe('paneRoomsOf', () => {
  it('has no room to make with no drag or no landing', () => {
    expect(paneRoomsOf({ view: null })).toEqual([]);
    expect(paneRoomsOf({ view: viewOf(null) })).toEqual([]);
  });

  it('moves the cells that the drop would move and not the dragged one', () => {
    const narrow = { x: 0, y: 0, width: 400, height: 400 };
    const rooms = paneRoomsOf({
      view: viewOf([
        { id: 'a', rect: narrow },
        { id: 'b', rect: RIGHT },
        { id: 'c', rect: { x: 408, y: 0, width: 200, height: 400 } },
      ]),
    });
    expect(rooms).toEqual([{ id: 'a', from: LEFT, to: narrow }]);
  });

  it('moves the dragged cell to its landing when it is a placed session', () => {
    const rooms = paneRoomsOf({
      view: { ...viewOf([{ id: 'a', rect: RIGHT }]), id: 'a' },
    });
    expect(rooms).toEqual([{ id: 'a', from: LEFT, to: RIGHT }]);
  });

  it('leaves the dragged cell where it is when its landing is the same place', () => {
    const rooms = paneRoomsOf({
      view: { ...viewOf([{ id: 'a', rect: LEFT }]), id: 'a' },
    });
    expect(rooms).toEqual([]);
  });
});
