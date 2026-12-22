// @vitest-environment happy-dom

import { createRef, useContext } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DockGridHarness } from './DockGridHarness';
import { DrawerFrame } from '../components/DrawerFrame';
import { DockCellContext } from '../dockCellContext';
import type { DockGridSpec } from '../dockGridSpec';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';

const RECTS: Record<string, DOMRect> = {
  terminal: new DOMRect(0, 0, 400, 600),
  browser: new DOMRect(412, 0, 400, 600),
};

const GRID = new DOMRect(0, 0, 812, 600);

const BODY = new DOMRect(0, 0, 380, 520);

const GridCell = () => {
  const key = useContext(DockCellContext) ?? 'none';
  return (
    <DrawerFrame title={key === 'terminal' ? 'Terminal' : 'Browser'} onClose={() => undefined}>
      <p>{key}</p>
    </DrawerFrame>
  );
};

type GridParams = {
  readonly isTerminalShown: boolean;
};

type RenderParams = {
  readonly isRoomy?: boolean;
  readonly isWide?: boolean;
};

const renderGrid = ({ isRoomy = true, isWide = false }: RenderParams = {}) => {
  const original = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(
    this: Element,
  ) {
    if (this.hasAttribute('data-dock-grid')) {
      return GRID;
    }
    if (this.hasAttribute('data-pane-body')) {
      return BODY;
    }
    const key = this.getAttribute('data-dock-pane');
    return key === null ? original.call(this) : (RECTS[key] ?? original.call(this));
  });
  const onMove = vi.fn();
  const gridRef = createRef<HTMLDivElement>();
  const gridOf = ({ isTerminalShown }: GridParams) => {
    const spec: DockGridSpec = {
      columns: [
        ...(isTerminalShown ? [[{ key: 'terminal', sizing: 'side' as const }]] : []),
        [{ key: 'browser', sizing: 'tool' }],
      ],
      focus: 'page',
      onFocus: () => undefined,
      onMove,
    };
    return (
      <DockGridHarness
        gridRef={gridRef}
        spec={spec}
        cell={<GridCell />}
        columns={[
          ...(isTerminalShown
            ? [{ width: 400, dragMax: 600, panes: [{ key: 'terminal', weight: 1 }] }]
            : []),
          { width: 400, dragMax: 600, panes: [{ key: 'browser', weight: 1 }] },
        ]}
        handles={[]}
        isFramed
        isFocusShown={false}
        isFloating={false}
        canDrop={() => isRoomy}
        boxesOf={() =>
          isWide
            ? [
                {
                  width: 900,
                  dragMax: 900,
                  panes: [{ key: 'browser', weight: 1, tabs: ['browser', 'terminal'] }],
                },
              ]
            : null
        }
      />
    );
  };
  const view = render(gridOf({ isTerminalShown: true }));
  const closeTerminal = () => view.rerender(gridOf({ isTerminalShown: false }));
  return { onMove, closeTerminal };
};

type PointerParams = {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly isHeld?: boolean;
  readonly isAlt?: boolean;
};

const pointer = ({ type, x, y, isHeld = true, isAlt = false }: PointerParams) => {
  act(() => {
    window.dispatchEvent(
      new MouseEvent(type, {
        clientX: x,
        clientY: y,
        button: 0,
        buttons: isHeld ? 1 : 0,
        altKey: isAlt,
      }),
    );
  });
};

const nextFrame = async () => {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
};

const pressTerminal = () => {
  const source = document.querySelector<HTMLElement>(
    '[data-dock-pane="terminal"] [data-dock-drag-source]',
  );
  if (source === null) {
    throw new Error('the Terminal head is a drag source');
  }
  fireEvent.pointerDown(source, { clientX: 200, clientY: 20, button: 0, buttons: 1 });
};

const dragTo = async ({ x, y }: Pick<PointerParams, 'x' | 'y'>) => {
  pressTerminal();
  pointer({ type: 'pointermove', x, y });
  await nextFrame();
};

const statusOf = (): string => document.querySelector('[data-drop-live]')?.textContent ?? '';

const IDLE = 'Drop on a highlighted area, Esc to cancel.';

afterEach(() => {
  RECTS.browser = new DOMRect(412, 0, 400, 600);
  cleanup();
  vi.restoreAllMocks();
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
});

const bodiesOf = (): ReadonlyArray<HTMLElement> =>
  Array.from(document.querySelectorAll<HTMLElement>('[data-pane-body]'));

describe('dragging a panel by its head', () => {
  it('pins the body of every panel at its size for the whole drag and frees it at the drop', async () => {
    renderGrid();
    expect(bodiesOf()).toHaveLength(2);

    await dragTo({ x: 600, y: 300 });

    bodiesOf().forEach((body) => {
      expect(body.style.width).toBe('380px');
      expect(body.style.height).toBe('520px');
      expect(body.style.flex).toBe('0 0 auto');
    });
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });

    bodiesOf().forEach((body) => {
      expect(body.style.width).toBe('');
      expect(body.style.height).toBe('');
      expect(body.style.flex).toBe('');
    });
  });

  it('frees the bodies when the drag is cancelled with Escape', async () => {
    renderGrid();

    await dragTo({ x: 600, y: 300 });
    fireEvent.keyDown(window, { key: 'Escape' });

    bodiesOf().forEach((body) => {
      expect(body.style.width).toBe('');
    });
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('merges the panel into another one from the middle of it', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 600, y: 300 });

    expect(document.body.getAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe('move');
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });

    expect(onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'tab', key: 'browser' },
    });
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('marks a merge as a tab joining the head of the panel, never a landing over it', async () => {
    renderGrid({ isWide: true });

    await dragTo({ x: 600, y: 300 });

    const marks = Array.from(document.querySelectorAll<HTMLElement>('[data-drop-mark]')).map(
      (mark) => mark.dataset.dropMark,
    );
    expect(marks).not.toContain('landing');
    expect(marks).toContain('insert');
  });

  it('makes a tab from the head or the centre of another panel and a split from an edge band', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 600, y: 20 });
    pointer({ type: 'pointerup', x: 600, y: 20, isHeld: false });

    expect(onMove).toHaveBeenLastCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'tab', key: 'browser' },
    });

    await dragTo({ x: 600, y: 300 });
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });

    expect(onMove).toHaveBeenLastCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'tab', key: 'browser' },
    });

    await dragTo({ x: 600, y: 100 });
    pointer({ type: 'pointerup', x: 600, y: 100, isHeld: false });

    expect(onMove).toHaveBeenLastCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'above', key: 'browser' },
    });

    await dragTo({ x: 600, y: 550 });
    pointer({ type: 'pointerup', x: 600, y: 550, isHeld: false });

    expect(onMove).toHaveBeenLastCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'below', key: 'browser' },
    });
  });

  it('commits a move on every edge bar it draws', async () => {
    const { onMove } = renderGrid();
    await dragTo({ x: 600, y: 300 });
    const centres = Array.from(
      document.querySelectorAll<HTMLElement>('[data-drop-mark="edge"]'),
    ).map((bar) => ({
      x: Number.parseFloat(bar.style.left) + Number.parseFloat(bar.style.width) / 2,
      y: Number.parseFloat(bar.style.top) + Number.parseFloat(bar.style.height) / 2,
    }));
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });
    onMove.mockClear();

    expect(centres.length).toBeGreaterThan(0);
    for (const centre of centres) {
      await dragTo(centre);
      pointer({ type: 'pointerup', x: centre.x, y: centre.y, isHeld: false });
    }

    expect(onMove).toHaveBeenCalledTimes(centres.length);
  });

  it('draws no bar for a split that would fold a panel into tabs', async () => {
    renderGrid({ isWide: true });

    await dragTo({ x: 600, y: 300 });

    expect(document.querySelectorAll('[data-drop-mark="edge"]')).toHaveLength(0);
  });

  it('draws no bar when the layout cannot hold any move', async () => {
    renderGrid({ isRoomy: false });

    await dragTo({ x: 600, y: 300 });

    expect(document.querySelectorAll('[data-drop-mark="edge"]')).toHaveLength(0);
  });

  it('places the panel at the right edge of the dock', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 790, y: 300 });
    pointer({ type: 'pointerup', x: 790, y: 300, isHeld: false });

    expect(onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'beside', key: 'browser', side: 'after' },
    });
  });

  it('swaps the two panels when Option is held over Merge', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 600, y: 300 });
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false, isAlt: true });

    expect(onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'swap', key: 'browser' },
    });
  });

  it('offers no landing on the side the panel is already on', async () => {
    renderGrid();

    await dragTo({ x: 10, y: 300 });

    expect(statusOf()).toBe(IDLE);
    expect(document.querySelector('[data-dock-zone]')).toBeNull();
  });

  it('offers no landing where the page would lose its room, and drops nothing', async () => {
    const { onMove } = renderGrid({ isRoomy: false });

    await dragTo({ x: 600, y: 300 });

    expect(statusOf()).toBe(IDLE);
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('keeps the page undimmed and the Browser cover signal up while dragging', async () => {
    renderGrid();

    await dragTo({ x: 600, y: 300 });

    expect(document.querySelector('[data-dock-dim]')).toBeNull();
    expect(document.body.getAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe('move');
  });

  it('clears the live line when the pointer leaves every card', async () => {
    renderGrid();

    await dragTo({ x: 600, y: 300 });
    expect(document.querySelector('[data-drop-live]')?.textContent).toContain('Merge into');

    pointer({ type: 'pointermove', x: 200, y: 300 });
    await nextFrame();

    expect(document.querySelector('[data-drop-live]')?.textContent).toBe(
      'Drop on a highlighted area, Esc to cancel.',
    );
  });

  it('waits 80 ms before the ghost moves to another landing', async () => {
    renderGrid();

    await dragTo({ x: 600, y: 300 });
    pointer({ type: 'pointermove', x: 600, y: 550 });
    await nextFrame();
    expect(statusOf()).toContain('Merge into');

    await vi.waitFor(() => expect(statusOf()).toContain('Place below'));
  });

  it('walks the cards with the arrows and drops on Enter, choosing nothing before', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 100, y: 300 });
    const grid = document.querySelector('[data-dock-grid]');
    if (grid === null) {
      throw new Error('the grid is drawn');
    }
    fireEvent.keyDown(grid, { key: 'Enter' });
    expect(onMove).not.toHaveBeenCalled();

    fireEvent.keyDown(grid, { key: 'ArrowRight' });
    expect(statusOf()).toBe('Merge into Browser as a tab, 1 of 4');
    fireEvent.keyDown(grid, { key: 'Enter' });

    expect(onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'tab', key: 'browser' },
    });
  });

  it('draws no label on any landing while it drags', async () => {
    renderGrid();

    await dragTo({ x: 100, y: 300 });

    expect(document.querySelector('[data-dock-zone]')).toBeNull();
    expect(document.querySelector('[data-drop-chip]')?.textContent).toBe('Terminal');
  });

  it('cancels with Esc', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 600, y: 300 });
    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });

    expect(onMove).not.toHaveBeenCalled();
    expect(document.querySelector('[data-dock-drop]')).toBeNull();
  });

  it('cancels when the window loses focus', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 600, y: 300 });
    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });

    expect(onMove).not.toHaveBeenCalled();
    expect(document.querySelector('[data-dock-drop]')).toBeNull();
  });

  it('cancels when the pointer is cancelled', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 600, y: 300 });
    pointer({ type: 'pointercancel', x: 600, y: 300, isHeld: false });
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });

    expect(onMove).not.toHaveBeenCalled();
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('cancels when a move arrives with no button held', async () => {
    const { onMove } = renderGrid();

    await dragTo({ x: 600, y: 300 });
    pointer({ type: 'pointermove', x: 610, y: 300, isHeld: false });
    pointer({ type: 'pointerup', x: 610, y: 300, isHeld: false });

    expect(onMove).not.toHaveBeenCalled();
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('starts nothing under 4px, so a click on the head stays a click', () => {
    const { onMove } = renderGrid();

    pressTerminal();
    pointer({ type: 'pointermove', x: 202, y: 21 });
    pointer({ type: 'pointerup', x: 202, y: 21, isHeld: false });

    expect(onMove).not.toHaveBeenCalled();
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });
});

type EndedParams = {
  readonly onMove: ReturnType<typeof vi.fn>;
};

describe('a dock drag that goes wrong', () => {
  const dragged = async () => {
    const view = renderGrid();
    await dragTo({ x: 600, y: 300 });
    expect(statusOf()).toContain('Merge into');
    return view;
  };

  const expectEnded = ({ onMove }: EndedParams) => {
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });
    expect(onMove).not.toHaveBeenCalled();
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
    expect(document.querySelector('[data-dock-chip]')).toBeNull();
  };

  it('ends with no write when the pointer capture is lost', async () => {
    const view = await dragged();

    act(() => {
      document
        .querySelector('[data-dock-pane="terminal"] [data-dock-drag-source]')
        ?.dispatchEvent(new Event('lostpointercapture'));
    });

    expectEnded(view);
  });

  it('ends with no write when the page is hidden', async () => {
    const view = await dragged();

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });

    expectEnded(view);
  });

  it('ends with no write on a right click', async () => {
    const view = await dragged();

    act(() => {
      window.dispatchEvent(new Event('contextmenu'));
    });

    expectEnded(view);
  });

  it('ends with no write when the pointer is released outside the window', async () => {
    const { onMove } = await dragged();

    pointer({ type: 'pointerup', x: window.innerWidth + 40, y: 300, isHeld: false });

    expect(onMove).not.toHaveBeenCalled();
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('freezes the zones again after a window resize', async () => {
    await dragged();

    RECTS.browser = new DOMRect(700, 0, 112, 600);
    window.dispatchEvent(new Event('resize'));
    await nextFrame();
    await nextFrame();

    expect(statusOf()).toBe(IDLE);
  });

  it('ends with no write when the dragged panel closed, and says so', async () => {
    const { onMove, closeTerminal } = await dragged();

    act(() => {
      closeTerminal();
    });

    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
    expect(document.querySelector('[data-dock-chip]')).toBeNull();
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });
    expect(onMove).not.toHaveBeenCalled();
  });

  it('draws the landing at the new size after a resize over the same target', async () => {
    renderGrid({ isWide: true });
    await dragTo({ x: 600, y: 300 });
    const washWidth = (): number =>
      Number.parseFloat(
        document.querySelector<HTMLElement>('[data-drop-mark="wash"]')?.style.width ?? '0',
      );
    expect(washWidth()).toBe(400);

    RECTS.browser = new DOMRect(500, 0, 300, 600);
    window.dispatchEvent(new Event('resize'));
    await nextFrame();
    await nextFrame();

    expect(statusOf()).toContain('Merge into');
    expect(washWidth()).toBe(300);
  });

  it('commits the landing it keeps 6 px past its edge', async () => {
    const { onMove } = await dragged();

    pointer({ type: 'pointermove', x: 412 - 6, y: 300 });
    await nextFrame();
    pointer({ type: 'pointerup', x: 412 - 6, y: 300, isHeld: false });

    expect(onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'tab', key: 'browser' },
    });
  });

  it('keeps the chosen landing for 8 px past its edge', async () => {
    await dragged();

    pointer({ type: 'pointermove', x: 412 - 6, y: 300 });
    await nextFrame();

    expect(statusOf()).toContain('Merge into');
  });
});
