import { describe, expect, it } from 'vitest';
import { stageGuestRoomsOf } from './stageGuestRoomsOf';

const LEFT = { x: 0, y: 0, width: 400, height: 600 };
const RIGHT = { x: 408, y: 0, width: 400, height: 600 };

describe('stageGuestRoomsOf', () => {
  it('moves a session that the guest landing pushes aside', () => {
    const rooms = stageGuestRoomsOf({
      cells: [
        { id: 'a', rect: LEFT },
        { id: 'b', rect: RIGHT },
      ],
      landed: [
        { id: 'a', rect: { ...LEFT, height: 296 } },
        { id: 'b', rect: RIGHT },
      ],
    });
    expect(rooms).toEqual([{ id: 'a', from: LEFT, to: { ...LEFT, height: 296 } }]);
  });

  it('leaves a session alone when it moves by a pixel or has no landing', () => {
    const rooms = stageGuestRoomsOf({
      cells: [
        { id: 'a', rect: LEFT },
        { id: 'b', rect: RIGHT },
      ],
      landed: [{ id: 'a', rect: { ...LEFT, width: 401 } }],
    });
    expect(rooms).toEqual([]);
  });
});
