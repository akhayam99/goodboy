import { describe, expect, it, vi } from 'vitest';
import type { PaneNode } from '@goodboy/ui';
import { stageGuestSpotsOf } from './stageGuestSpotsOf';

const TREE: PaneNode = {
  kind: 'split',
  axis: 'row',
  weights: [1, 1],
  children: [
    { kind: 'leaf', id: 'ledger-core' },
    { kind: 'leaf', id: 'notify-relay' },
  ],
};

const STAGE = { x: 0, y: 0, width: 1200, height: 800 };

const CELLS = [
  { id: 'ledger-core', rect: { x: 0, y: 0, width: 596, height: 800 } },
  { id: 'notify-relay', rect: { x: 604, y: 0, width: 596, height: 800 } },
];

const HINTS = { isTerminalOpen: true, isSidebarShown: true };

describe('stageGuestSpotsOf', () => {
  it('lays the stage at the width the dock leaves and says the width the page needs', () => {
    const widthOf = vi.fn(() => 900);

    const spots = stageGuestSpotsOf({
      tree: TREE,
      soloId: 'ledger-core',
      key: 'terminal:harborline',
      cells: CELLS,
      stage: STAGE,
      room: { width: STAGE.width, height: STAGE.height },
      hints: HINTS,
      nameOf: ({ id }) => id,
      widthOf,
    });
    const foot = spots.find((spot) => spot.id === 'ledger-core:bottom');

    expect(widthOf).toHaveBeenCalled();
    expect(foot?.pageMinWidth).toBeGreaterThan(0);
    expect(foot?.rooms?.some((room) => room.to.width < room.from.width)).toBe(true);
  });
});
