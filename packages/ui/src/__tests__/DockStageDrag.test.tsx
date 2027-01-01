// @vitest-environment happy-dom

import { createRef, useContext } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DockGridHarness } from './DockGridHarness';
import { DrawerFrame } from '../components/DrawerFrame';
import { DockCellContext } from '../dockCellContext';
import { dockFrameProbe } from '../dockFrameProbe';
import type { DockGridSpec } from '../dockGridSpec';
import type { DockStageSpot } from '../dockStageSpot';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';

const TERMINAL = new DOMRect(0, 0, 400, 600);
const GRID = new DOMRect(0, 0, 400, 600);

const GUTTER: DockStageSpot = {
  id: 'ledger:right',
  anchorId: 'ledger',
  side: 'right',
  hit: { x: 100, y: 700, width: 48, height: 100 },
  bar: { x: 122, y: 712, width: 3, height: 76 },
  landing: { x: 90, y: 700, width: 70, height: 100 },
  label: 'Between Ledger core and Notify relay',
  isGutter: true,
};

const FOOT: DockStageSpot = {
  id: 'ledger:bottom',
  anchorId: 'ledger',
  side: 'bottom',
  hit: { x: 20, y: 760, width: 80, height: 40 },
  bar: { x: 32, y: 785, width: 56, height: 3 },
  landing: { x: 20, y: 740, width: 80, height: 60 },
  label: 'Under Ledger core',
  isGutter: false,
};

const Cell = () => {
  const key = useContext(DockCellContext) ?? 'none';
  return (
    <DrawerFrame title="Terminal" onClose={() => undefined}>
      <p>{key}</p>
    </DrawerFrame>
  );
};

const renderGrid = ({ spots }: { readonly spots: ReadonlyArray<DockStageSpot> }) => {
  const original = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(
    this: Element,
  ) {
    if (this.hasAttribute('data-dock-grid')) {
      return GRID;
    }
    return this.getAttribute('data-dock-pane') === 'terminal' ? TERMINAL : original.call(this);
  });
  vi.stubGlobal('innerWidth', 1600);
  vi.stubGlobal('innerHeight', 1200);
  const onMove = vi.fn();
  const spotsOf = vi.fn(() => spots);
  const spec: DockGridSpec = {
    columns: [[{ key: 'terminal', sizing: 'side' }]],
    focus: 'page',
    onFocus: () => undefined,
    onMove,
    stage: { spotsOf },
  };
  render(
    <DockGridHarness
      gridRef={createRef<HTMLDivElement>()}
      spec={spec}
      cell={<Cell />}
      columns={[{ width: 400, dragMax: 600, panes: [{ key: 'terminal', weight: 1 }] }]}
      handles={[]}
      isFramed
      isFocusShown={false}
      isFloating={false}
      canDrop={() => true}
      boxesOf={() => null}
    />,
  );
  return { onMove, spotsOf };
};

type PointerParams = {
  readonly type: string;
  readonly x: number;
  readonly y: number;
  readonly isHeld?: boolean;
};

const pointer = ({ type, x, y, isHeld = true }: PointerParams) => {
  act(() => {
    window.dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: isHeld ? 1 : 0 }),
    );
  });
};

const nextFrame = async () => {
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
};

const dragTo = async ({ x, y }: Pick<PointerParams, 'x' | 'y'>) => {
  const source = document.querySelector<HTMLElement>(
    '[data-dock-pane="terminal"] [data-dock-drag-source]',
  );
  if (source === null) {
    throw new Error('the Terminal head is a drag source');
  }
  fireEvent.pointerDown(source, { clientX: 200, clientY: 20, button: 0, buttons: 1 });
  pointer({ type: 'pointermove', x, y });
  await nextFrame();
};

const statusOf = (): string => document.querySelector('[data-drop-live]')?.textContent ?? '';

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
});

describe('dragging a Terminal onto the stage', () => {
  it('asks the stage for its targets of that panel at the lift', async () => {
    const { spotsOf } = renderGrid({ spots: [GUTTER] });

    await dragTo({ x: 120, y: 750 });

    expect(spotsOf).toHaveBeenCalledWith({ key: 'terminal' });
  });

  it('says the result in the chip and carries the panel to the gutter', async () => {
    renderGrid({ spots: [GUTTER, FOOT] });

    await dragTo({ x: 120, y: 750 });

    expect(statusOf()).toBe('Between Ledger core and Notify relay');
    expect(document.querySelector('[data-dock-pane="terminal"][data-dock-landed]')).not.toBeNull();
    expect(document.querySelector('[data-drop-mark="landing"]')).toBeNull();
    expect(document.querySelectorAll('[data-drop-mark="edge"]').length).toBeGreaterThan(0);
  });

  it('drops between two sessions with the stage target named by its anchor', async () => {
    const { onMove } = renderGrid({ spots: [GUTTER, FOOT] });

    await dragTo({ x: 120, y: 750 });
    pointer({ type: 'pointerup', x: 120, y: 750, isHeld: false });

    expect(onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'stage', anchorId: 'ledger', side: 'right' },
    });
  });

  it('drops under one cell from its foot', async () => {
    const { onMove } = renderGrid({ spots: [GUTTER, FOOT] });

    await dragTo({ x: 40, y: 780 });

    expect(statusOf()).toBe('Under Ledger core');
    pointer({ type: 'pointerup', x: 40, y: 780, isHeld: false });

    expect(onMove).toHaveBeenCalledWith({
      key: 'terminal',
      unit: 'cell',
      target: { at: 'stage', anchorId: 'ledger', side: 'bottom' },
    });
  });

  it('lets the gutter win where it overlaps the foot of a cell', async () => {
    renderGrid({ spots: [FOOT, GUTTER] });

    await dragTo({ x: 110, y: 780 });

    expect(statusOf()).toBe('Between Ledger core and Notify relay');
  });

  it('moves the dock panes the next stage would move, while the stage target is armed', async () => {
    const wide = { width: 400, dragMax: 600, panes: [{ key: 'terminal', weight: 1 }] };
    const unpublish = dockFrameProbe.publish({
      probe: ({ pageMinWidth, without }) =>
        pageMinWidth === 900 && without === 'terminal'
          ? {
              grid: { x: 1200, y: 0, width: 400, height: 600 },
              now: { boxes: [wide], mode: 'push' },
              next: { boxes: [{ ...wide, width: 300 }], mode: 'push' },
            }
          : null,
    });
    renderGrid({ spots: [{ ...GUTTER, pageMinWidth: 900 }] });

    await dragTo({ x: 120, y: 750 });
    const pane = document.querySelector<HTMLElement>('[data-dock-pane="terminal"]');
    unpublish();

    expect(pane?.style.width).toBe('300px');
  });

  it('writes nothing when Esc cancels over a stage target', async () => {
    const { onMove } = renderGrid({ spots: [GUTTER] });

    await dragTo({ x: 120, y: 750 });
    fireEvent.keyDown(document, { key: 'Escape' });

    expect(onMove).not.toHaveBeenCalled();
  });
});
