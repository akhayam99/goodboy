// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { dockFrozenPressOf } from '../dockFrozenPressOf';
import type { DockPress } from '../dockPressOf';

const press: DockPress = {
  key: 'monitoring',
  unit: 'panel',
  pointerId: 1,
  startX: 0,
  startY: 0,
  isActive: false,
  zones: [],
  names: {},
  dock: null,
  panes: [],
  title: 'Monitoring',
  isKeyboard: false,
  intake: null,
};

afterEach(() => {
  vi.restoreAllMocks();
  document.body.replaceChildren();
});

describe('the frozen press', () => {
  it('measures the cells of the foot next to the dock panes, so a foot cell can travel', () => {
    const root = document.createElement('div');
    const foot = document.createElement('div');
    foot.dataset.dockBottomPane = 'monitoring';
    root.append(foot);
    document.body.append(root);
    vi.spyOn(foot, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 520, 1000, 280));

    const frozen = dockFrozenPressOf({
      root,
      grid: null,
      press,
      columns: [],
      groups: {},
      bottom: ['monitoring'],
      bottomHeight: 280,
      boxes: [],
      canDrop: () => true,
      boxesOf: () => null,
    });

    expect(frozen.panes).toEqual([
      { key: 'monitoring', rect: { x: 0, y: 520, width: 1000, height: 280 } },
    ]);
  });
});
