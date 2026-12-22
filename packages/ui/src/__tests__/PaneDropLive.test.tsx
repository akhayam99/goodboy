// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { PaneDropGhost } from '../pane/PaneDropGhost';
import { paneDragStore } from '../pane/paneDragStore';
import { paneDropRegistry, type PaneDropTarget } from '../pane/paneDropTarget';
import { paneZoneKeyOf } from '../pane/paneZoneKeyOf';
import { usePaneDrag } from '../pane/usePaneDrag';

const LEFT = { x: 0, y: 0, width: 400, height: 300 };
const RIGHT = { x: 408, y: 0, width: 400, height: 300 };

type HarnessProps = {
  readonly id: string;
};

const Harness = ({ id }: HarnessProps) => {
  const drag = usePaneDrag();
  return (
    <div>
      <div data-cell="a" style={{ width: 400, height: 300 }} />
      <div data-cell="c" style={{ width: 400, height: 300 }} />
      <button
        type="button"
        data-testid="handle"
        onPointerDown={(event) => drag.start({ event, id, title: 'Harborline' })}
      >
        drag
      </button>
      <PaneDropGhost />
    </div>
  );
};

const targetOf = (): PaneDropTarget => ({
  cells: () => [
    { id: 'a', rect: LEFT },
    { id: 'c', rect: RIGHT },
  ],
  stage: () => ({ x: 0, y: 0, width: 808, height: 300 }),
  judge: () => ({ isAllowed: true, label: 'Move' }),
  landing: ({ zone }) =>
    zone.kind === 'edge' && zone.anchorId === 'a'
      ? [
          { id: 'a', rect: RIGHT },
          { id: 'c', rect: LEFT },
        ]
      : [
          { id: 'a', rect: { ...LEFT, width: 200 } },
          { id: 'c', rect: { ...RIGHT, x: 208 } },
        ],
  element: ({ id }) => document.querySelector<HTMLElement>(`[data-cell="${id}"]`),
  onDrop: async () => true,
});

const press = ({ x, y }: { readonly x: number; readonly y: number }) => {
  fireEvent.pointerMove(window, { buttons: 1, clientX: x, clientY: y, pointerId: 1 });
};

const lift = (view: ReturnType<typeof render>) => {
  fireEvent.pointerDown(view.getByTestId('handle'), {
    button: 0,
    clientX: 10,
    clientY: 10,
    pointerId: 1,
  });
  press({ x: 30, y: 30 });
};

afterEach(() => {
  vi.useRealTimers();
  cleanup();
  paneDragStore.set({ view: null });
});

describe('pane drag as the layout', () => {
  it('moves the lifted cell to its landing and draws no outline for it', () => {
    const unregister = paneDropRegistry.register({ target: targetOf() });
    const view = render(<Harness id="a" />);
    lift(view);
    press({ x: 420, y: 150 });

    const lifted = document.querySelector<HTMLElement>('[data-cell="a"]');
    expect(lifted?.style.transform).not.toBe('');
    expect(document.querySelector('[data-drop-mark="landing"]')).toBeNull();
    unregister();
  });

  it('keeps the outline for a session that has no body on the stage yet', () => {
    const unregister = paneDropRegistry.register({
      target: { ...targetOf(), landing: () => [{ id: 'z', rect: RIGHT }] },
    });
    const view = render(<Harness id="z" />);
    lift(view);
    press({ x: 420, y: 150 });

    expect(document.querySelector('[data-drop-mark="landing"]')).not.toBeNull();
    unregister();
  });

  it('waits 80 ms before moving from one target to another', () => {
    vi.useFakeTimers();
    const unregister = paneDropRegistry.register({ target: targetOf() });
    const view = render(<Harness id="z" />);
    lift(view);
    const first = paneZoneKeyOf({ zone: paneDragStore.get()?.zone ?? null });
    press({ x: 200, y: 150 });

    expect(first).toBe('a:left');
    expect(paneZoneKeyOf({ zone: paneDragStore.get()?.zone ?? null })).toBe(first);
    act(() => {
      vi.advanceTimersByTime(79);
    });
    expect(paneZoneKeyOf({ zone: paneDragStore.get()?.zone ?? null })).toBe(first);
    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(paneZoneKeyOf({ zone: paneDragStore.get()?.zone ?? null })).toBe('a:centre');
    unregister();
  });

  it('arms the first target at once', () => {
    const unregister = paneDropRegistry.register({ target: targetOf() });
    const view = render(<Harness id="z" />);
    lift(view);
    press({ x: 200, y: 150 });

    expect(paneDragStore.get()?.zone).not.toBeNull();
    unregister();
  });

  it('asks the dock to follow the next stage tree', () => {
    const pageMinWidth = vi.fn(() => 900);
    const unregister = paneDropRegistry.register({ target: { ...targetOf(), pageMinWidth } });
    const view = render(<Harness id="z" />);
    lift(view);
    press({ x: 200, y: 150 });

    expect(pageMinWidth).toHaveBeenCalled();
    unregister();
  });
});
