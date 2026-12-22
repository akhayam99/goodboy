// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { PaneJudgement } from '../pane/paneDropTarget';
import { DropLiveRegion } from '../dropRoom/DropLiveRegion';
import { PaneDropGhost } from '../pane/PaneDropGhost';
import { paneDragStore } from '../pane/paneDragStore';
import { paneDropRegistry, type PaneDropTarget } from '../pane/paneDropTarget';
import { usePaneDrag } from '../pane/usePaneDrag';

const RECT = { x: 0, y: 0, width: 400, height: 300 };

const Harness = () => {
  const drag = usePaneDrag();
  return (
    <div>
      <div data-cell="a" style={{ width: 400, height: 300 }}>
        cell
      </div>
      <button
        type="button"
        data-testid="handle"
        onPointerDown={(event) => drag.start({ event, id: 'b', title: 'Harborline' })}
      >
        drag
      </button>
      <PaneDropGhost />
      <DropLiveRegion />
    </div>
  );
};

type TargetParams = {
  readonly onDrop: PaneDropTarget['onDrop'];
};

const targetOf = ({ onDrop }: TargetParams): PaneDropTarget => ({
  cells: () => [{ id: 'a', rect: RECT }],
  stage: () => RECT,
  judge: () => ({ isAllowed: true, label: 'Swap' }),
  landing: () => [
    { id: 'a', rect: { x: 200, y: 0, width: 200, height: 300 } },
    { id: 'b', rect: { x: 0, y: 0, width: 200, height: 300 } },
  ],
  element: ({ id }) => document.querySelector<HTMLElement>(`[data-cell="${id}"]`),
  onDrop,
});

type DropParams = {
  readonly onDrop: PaneDropTarget['onDrop'];
};

const dropOnCell = async ({ onDrop }: DropParams) => {
  const unregister = paneDropRegistry.register({ target: targetOf({ onDrop }) });
  const view = render(<Harness />);
  const handle = view.getByTestId('handle');
  fireEvent.pointerDown(handle, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.pointerMove(window, { buttons: 1, clientX: 100, clientY: 100, pointerId: 1 });
  fireEvent.pointerMove(window, { buttons: 1, clientX: 120, clientY: 150, pointerId: 1 });
  const cell = document.querySelector<HTMLElement>('[data-cell="a"]');
  const narrowed = cell?.style.width;
  await act(async () => {
    fireEvent.pointerUp(window, { clientX: 120, clientY: 150, pointerId: 1 });
  });
  return { cell, narrowed, unregister };
};

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  paneDragStore.set({ view: null });
});

describe('PaneDropGhost', () => {
  it('puts the panes back when the drop is refused', async () => {
    const { cell, narrowed, unregister } = await dropOnCell({ onDrop: async () => false });

    expect(narrowed).toBe('200px');
    expect(cell?.style.width).toBe('400px');
    unregister();
  });

  it('keeps the committed size when the drop succeeded', async () => {
    const { cell, narrowed, unregister } = await dropOnCell({ onDrop: async () => true });

    expect(narrowed).toBe('200px');
    expect(cell?.style.width).toBe('200px');
    unregister();
  });

  it('keeps one live region during a drag and says the armed result in it', () => {
    const unregister = paneDropRegistry.register({
      target: {
        ...targetOf({ onDrop: async () => true }),
        judge: () => ({ isAllowed: true, label: 'Right of Northwind' }),
      },
    });
    const view = render(<Harness />);
    fireEvent.pointerDown(view.getByTestId('handle'), {
      button: 0,
      clientX: 10,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 120, clientY: 150, pointerId: 1 });

    expect(document.querySelectorAll('[role="status"]')).toHaveLength(1);
    expect(document.querySelector('[data-drop-live]')?.textContent).toBe('Right of Northwind');
    expect(document.querySelector('[data-drop-chip]')?.textContent).toContain('Right of Northwind');
    unregister();
  });

  it('says a refusal in the chip only after the pointer rests 300 ms', () => {
    vi.useFakeTimers();
    const refusal: PaneJudgement = { isAllowed: false, sentence: 'Three sessions fit in a row.' };
    const unregister = paneDropRegistry.register({
      target: { ...targetOf({ onDrop: async () => true }), judge: () => refusal },
    });
    const view = render(<Harness />);
    fireEvent.pointerDown(view.getByTestId('handle'), {
      button: 0,
      clientX: 10,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 100, clientY: 100, pointerId: 1 });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 120, clientY: 150, pointerId: 1 });

    expect(document.querySelector('[data-drop-chip]')?.textContent).not.toContain('Three sessions');

    act(() => {
      vi.advanceTimersByTime(100);
    });
    act(() => {
      vi.advanceTimersByTime(350);
    });

    expect(document.querySelector('[data-drop-chip]')?.textContent).toContain('Three sessions');
    expect(document.querySelector('[data-drop-live]')?.textContent).toBe(
      'Three sessions fit in a row.',
    );
    unregister();
  });

  it('says so when the dragged pane closes during the drag', async () => {
    let isKnown = true;
    const unregister = paneDropRegistry.register({
      target: {
        ...targetOf({ onDrop: async () => true }),
        isKnown: () => isKnown,
        subscribe: ({ listener }) => {
          window.addEventListener('known-changed', listener);
          return () => window.removeEventListener('known-changed', listener);
        },
      },
    });
    const view = render(<Harness />);
    fireEvent.pointerDown(view.getByTestId('handle'), {
      button: 0,
      clientX: 10,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 100, clientY: 100, pointerId: 1 });
    isKnown = false;
    await act(async () => {
      window.dispatchEvent(new Event('known-changed'));
      await new Promise((resolve) => requestAnimationFrame(() => resolve(null)));
    });

    expect(paneDragStore.get()).toBeNull();
    expect(document.querySelector('[data-drop-live]')?.textContent).toBe(
      'Harborline closed, move cancelled.',
    );
    unregister();
  });
});
