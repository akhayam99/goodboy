// @vitest-environment happy-dom

import { createRef, useContext } from 'react';
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DockGridHarness } from './DockGridHarness';
import { DrawerFrame } from '../components/DrawerFrame';
import { DockCellContext } from '../dockCellContext';
import type { DockGridMove, DockGridSpec } from '../dockGridSpec';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';

type RejectionListener = (reason: unknown) => void;

declare const process: {
  readonly listeners: (event: 'unhandledRejection') => ReadonlyArray<RejectionListener>;
  readonly removeAllListeners: (event: 'unhandledRejection') => void;
  readonly on: (event: 'unhandledRejection', listener: RejectionListener) => void;
};

const RECTS: Record<string, DOMRect> = {
  terminal: new DOMRect(0, 0, 400, 600),
  browser: new DOMRect(412, 0, 400, 600),
};

const GRID = new DOMRect(0, 0, 812, 600);

const GridCell = () => {
  const key = useContext(DockCellContext) ?? 'none';
  return (
    <DrawerFrame title={key === 'terminal' ? 'Terminal' : 'Browser'} onClose={() => undefined}>
      <p>{key}</p>
    </DrawerFrame>
  );
};

type Answer = (params: DockGridMove) => Promise<boolean>;

const renderGrid = ({ onMove }: { readonly onMove: Answer }) => {
  const original = Element.prototype.getBoundingClientRect;
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function rectOf(
    this: Element,
  ) {
    if (this.hasAttribute('data-dock-grid')) {
      return GRID;
    }
    const key = this.getAttribute('data-dock-pane');
    return key === null ? original.call(this) : (RECTS[key] ?? original.call(this));
  });
  const spec: DockGridSpec = {
    columns: [[{ key: 'terminal', sizing: 'side' }], [{ key: 'browser', sizing: 'tool' }]],
    focus: 'page',
    onFocus: () => undefined,
    onMove,
  };
  render(
    <DockGridHarness
      gridRef={createRef<HTMLDivElement>()}
      spec={spec}
      cell={<GridCell />}
      columns={[
        { width: 400, dragMax: 600, panes: [{ key: 'terminal', weight: 1 }] },
        { width: 400, dragMax: 600, panes: [{ key: 'browser', weight: 1 }] },
      ]}
      handles={[]}
      isFramed
      isFocusShown={false}
      isFloating={false}
      canDrop={() => true}
      boxesOf={() => [
        {
          width: 400,
          dragMax: 600,
          panes: [
            { key: 'browser', weight: 1 },
            { key: 'terminal', weight: 1 },
          ],
        },
      ]}
    />,
  );
};

const pane = (key: string): HTMLElement => {
  const element = document.querySelector<HTMLElement>(`[data-dock-pane="${key}"]`);
  if (element === null) {
    throw new Error(`pane ${key} is drawn`);
  }
  return element;
};

const pointer = ({
  type,
  x,
  y,
  isHeld,
}: {
  type: string;
  x: number;
  y: number;
  isHeld: boolean;
}) => {
  act(() => {
    window.dispatchEvent(
      new MouseEvent(type, { clientX: x, clientY: y, button: 0, buttons: isHeld ? 1 : 0 }),
    );
  });
};

const dropBelowBrowser = async () => {
  const source = document.querySelector<HTMLElement>(
    '[data-dock-pane="terminal"] [data-dock-drag-source]',
  );
  if (source === null) {
    throw new Error('the Terminal pane is a drag source');
  }
  fireEvent.pointerDown(source, { clientX: 200, clientY: 20, button: 0, buttons: 1 });
  pointer({ type: 'pointermove', x: 600, y: 550, isHeld: true });
  await act(async () => {
    await new Promise((resolve) => requestAnimationFrame(resolve));
  });
  pointer({ type: 'pointerup', x: 600, y: 550, isHeld: false });
};

type Gate = {
  readonly promise: Promise<boolean>;
  readonly settle: (isMoved: boolean) => Promise<void>;
};

const gateOf = (): Gate => {
  let resolve: (isMoved: boolean) => void = () => undefined;
  const promise = new Promise<boolean>((done) => {
    resolve = done;
  });
  return {
    promise,
    settle: async (isMoved) => {
      await act(async () => {
        resolve(isMoved);
        await promise;
      });
    },
  };
};

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
});

describe('dropping a panel in the dock', () => {
  it('ends the drop and puts the frames back when the move throws at once', async () => {
    const others = process.listeners('unhandledRejection');
    const thrown = vi.fn();
    process.removeAllListeners('unhandledRejection');
    process.on('unhandledRejection', thrown);
    renderGrid({
      onMove: () => {
        throw new Error('the dock is gone');
      },
    });

    await dropBelowBrowser();
    await waitFor(() => expect(thrown).toHaveBeenCalledOnce());
    process.removeAllListeners('unhandledRejection');
    others.forEach((listener) => process.on('unhandledRejection', listener));

    expect(pane('browser').style.transform).toBe('');
    expect(document.querySelector('[data-drop-live]')?.textContent).toBe('Terminal did not move.');
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('keeps the previewed layout until the write lands, then hands it off with no frame of the old one', async () => {
    const gate = gateOf();
    renderGrid({ onMove: () => gate.promise });

    await dropBelowBrowser();

    expect(pane('browser').style.transform).not.toBe('');
    expect(pane('terminal').hasAttribute('data-dock-lifted')).toBe(true);
    expect(pane('terminal').hasAttribute('data-dock-landed')).toBe(true);
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(true);

    await gate.settle(true);

    expect(pane('browser').style.transform).toBe('');
    expect(pane('browser').style.width).toBe('');
    expect(pane('browser').style.transition).toBe('');
    expect(pane('terminal').hasAttribute('data-dock-lifted')).toBe(false);
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('brings every frame back and says so when the write is refused', async () => {
    const gate = gateOf();
    renderGrid({ onMove: () => gate.promise });

    await dropBelowBrowser();
    expect(pane('browser').style.transform).not.toBe('');
    await gate.settle(false);

    expect(pane('browser').style.transform).toBe('');
    expect(pane('terminal').hasAttribute('data-dock-landed')).toBe(false);
    expect(document.querySelector('[data-drop-live]')?.textContent).toBe('Terminal did not move.');
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('draws no landing outline and no sentence when the held panel itself is at its landing', async () => {
    renderGrid({ onMove: () => gateOf().promise });
    const source = document.querySelector<HTMLElement>(
      '[data-dock-pane="terminal"] [data-dock-drag-source]',
    );
    if (source === null) {
      throw new Error('the Terminal pane is a drag source');
    }
    fireEvent.pointerDown(source, { clientX: 200, clientY: 20, button: 0, buttons: 1 });
    pointer({ type: 'pointermove', x: 600, y: 550, isHeld: true });
    await act(async () => {
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    const marks = Array.from(document.querySelectorAll<HTMLElement>('[data-drop-mark]')).map(
      (mark) => mark.dataset.dropMark,
    );
    expect(marks).not.toContain('landing');
    expect(document.querySelector('[data-drop-chip]')?.textContent).toBe('Terminal');
  });
});
