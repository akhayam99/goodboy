// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { paneDragStore } from '../pane/paneDragStore';
import { paneDropRegistry, type PaneDropTarget } from '../pane/paneDropTarget';
import type { PaneCellBox } from '../pane/paneZoneAt';
import { usePaneDrag } from '../pane/usePaneDrag';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';

const WIDE = { x: 0, y: 0, width: 400, height: 300 };
const NARROW = { x: 0, y: 0, width: 200, height: 300 };

const Harness = () => {
  const drag = usePaneDrag();
  return (
    <button
      type="button"
      data-testid="handle"
      onPointerDown={(event) => drag.start({ event, id: 'notify-relay', title: 'notify-relay' })}
    >
      drag
    </button>
  );
};

type TargetParams = {
  readonly onDrop: PaneDropTarget['onDrop'];
  readonly cells?: () => ReadonlyArray<PaneCellBox>;
  readonly isKnown?: PaneDropTarget['isKnown'];
  readonly subscribe?: PaneDropTarget['subscribe'];
};

const targetOf = ({ onDrop, cells, isKnown, subscribe }: TargetParams): PaneDropTarget => ({
  cells: cells ?? (() => [{ id: 'ledger-core', rect: WIDE }]),
  stage: () => WIDE,
  judge: () => ({ isAllowed: true, label: 'Swap' }),
  landing: () => null,
  element: () => null,
  onDrop,
  ...(isKnown === undefined ? {} : { isKnown }),
  ...(subscribe === undefined ? {} : { subscribe }),
});

let unregister: (() => void) | null = null;

type SetupParams = Partial<TargetParams>;

const setup = ({ onDrop = vi.fn(() => true), ...rest }: SetupParams = {}) => {
  unregister = paneDropRegistry.register({ target: targetOf({ onDrop, ...rest }) });
  const view = render(<Harness />);
  const handle = view.getByTestId('handle');
  fireEvent.pointerDown(handle, { button: 0, clientX: 10, clientY: 10, pointerId: 1 });
  fireEvent.pointerMove(window, { buttons: 1, clientX: 100, clientY: 100, pointerId: 1 });
  return { onDrop, handle };
};

const isEnded = (): boolean =>
  paneDragStore.get() === null && !document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE);

type PointParams = {
  readonly x: number;
  readonly y: number;
};

const dropAt = async ({ x, y }: PointParams) => {
  await act(async () => {
    fireEvent.pointerUp(window, { clientX: x, clientY: y, pointerId: 1 });
  });
};

beforeEach(() => {
  vi.useRealTimers();
});

afterEach(() => {
  cleanup();
  unregister?.();
  unregister = null;
  paneDragStore.set({ view: null });
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
});

describe('a release before the next zone is drawn', () => {
  const PAIR_CELLS: ReadonlyArray<PaneCellBox> = [
    { id: 'ledger-core', rect: WIDE },
    { id: 'payments-api', rect: { x: 408, y: 0, width: 400, height: 300 } },
  ];

  it('drops on the zone on screen, not on the one still waiting', async () => {
    const { onDrop } = setup({ cells: () => PAIR_CELLS });
    const shown = paneDragStore.get()?.zone;
    fireEvent.pointerMove(window, { buttons: 1, clientX: 608, clientY: 150, pointerId: 1 });
    expect(paneDragStore.get()?.zone).toEqual(shown);

    await dropAt({ x: 608, y: 150 });

    expect(shown).toBeDefined();
    expect(onDrop).toHaveBeenCalledWith(expect.objectContaining({ zone: shown }));
  });

  it('drops on the next zone once it is drawn', async () => {
    const { onDrop } = setup({ cells: () => PAIR_CELLS });
    const first = paneDragStore.get()?.zone;
    fireEvent.pointerMove(window, { buttons: 1, clientX: 608, clientY: 150, pointerId: 1 });
    await waitFor(() => expect(paneDragStore.get()?.zone).not.toEqual(first));
    const shown = paneDragStore.get()?.zone;

    await dropAt({ x: 608, y: 150 });

    expect(onDrop).toHaveBeenCalledWith(expect.objectContaining({ zone: shown }));
  });
});

describe('a pane drag that goes wrong', () => {
  it('raises the Browser cover while it drags', () => {
    setup();

    expect(document.body.getAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe('move');
    expect(paneDragStore.get()).not.toBeNull();
  });

  it('ends with no write when Escape is pressed', async () => {
    const { onDrop } = setup();

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('ends with no write when the window loses focus', async () => {
    const { onDrop } = setup();

    act(() => {
      window.dispatchEvent(new Event('blur'));
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('ends with no write when the page is hidden', async () => {
    const { onDrop } = setup();

    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden');
    act(() => {
      document.dispatchEvent(new Event('visibilitychange'));
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });

  it('ends with no write when the pointer capture is lost', async () => {
    const { onDrop, handle } = setup();

    act(() => {
      handle.dispatchEvent(new Event('lostpointercapture'));
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('ends with no write when the pointer is cancelled', async () => {
    const { onDrop } = setup();

    act(() => {
      fireEvent.pointerCancel(window, { pointerId: 1 });
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('ends with no write on a right click', async () => {
    const { onDrop } = setup();

    act(() => {
      fireEvent.contextMenu(window);
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('ends with no write when a second pointer lands', async () => {
    const { onDrop } = setup();

    act(() => {
      fireEvent.pointerDown(window, { button: 0, pointerId: 2 });
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('ends with no write when the pointer is released outside the window', async () => {
    const { onDrop } = setup();

    await dropAt({ x: window.innerWidth + 40, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('measures the cells again after a window resize', async () => {
    let rect = WIDE;
    setup({ cells: () => [{ id: 'ledger-core', rect }] });
    expect(paneDragStore.get()?.cells[0]?.rect).toEqual(WIDE);

    rect = NARROW;
    await act(async () => {
      window.dispatchEvent(new Event('resize'));
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(paneDragStore.get()?.cells[0]?.rect).toEqual(NARROW);
  });

  it('drops the target of a cell that closed during the drag', async () => {
    let cells: ReadonlyArray<PaneCellBox> = [{ id: 'ledger-core', rect: WIDE }];
    let notify: () => void = () => undefined;
    setup({
      cells: () => cells,
      subscribe: ({ listener }) => {
        notify = listener;
        return () => undefined;
      },
    });
    expect(paneDragStore.get()?.cells).toHaveLength(1);

    cells = [];
    await act(async () => {
      notify();
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });

    expect(paneDragStore.get()?.cells).toEqual([]);
    expect(paneDragStore.get()?.marks).toEqual([]);
  });

  it('ends with no write when the dragged session closed', async () => {
    let isKnown = true;
    let notify: () => void = () => undefined;
    const { onDrop } = setup({
      isKnown: () => isKnown,
      subscribe: ({ listener }) => {
        notify = listener;
        return () => undefined;
      },
    });

    isKnown = false;
    await act(async () => {
      notify();
      await new Promise((resolve) => requestAnimationFrame(resolve));
    });
    await dropAt({ x: 100, y: 100 });

    expect(isEnded()).toBe(true);
    expect(onDrop).not.toHaveBeenCalled();
  });

  it('puts the cover down and writes nothing when the write is refused', async () => {
    const { onDrop } = setup({ onDrop: vi.fn(async () => false) });

    await dropAt({ x: 100, y: 100 });

    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(isEnded()).toBe(true);
  });

  it('starts no drag from a press that never moves', () => {
    unregister = paneDropRegistry.register({ target: targetOf({ onDrop: vi.fn() }) });
    const view = render(<Harness />);
    fireEvent.pointerDown(view.getByTestId('handle'), {
      button: 0,
      clientX: 10,
      clientY: 10,
      pointerId: 1,
    });
    fireEvent.pointerMove(window, { buttons: 1, clientX: 12, clientY: 10, pointerId: 1 });

    expect(isEnded()).toBe(true);
  });
});

type YieldParams = {
  readonly isYielded: () => boolean;
  readonly onFinish: () => void;
};

const YieldHarness = ({ isYielded, onFinish }: YieldParams) => {
  const drag = usePaneDrag();
  return (
    <button
      type="button"
      data-testid="handle"
      onPointerDown={(event) =>
        drag.start({ event, id: 'notify-relay', title: 'notify-relay', isYielded, onFinish })
      }
    >
      drag
    </button>
  );
};

const yieldSetup = ({ isYielded, onFinish }: YieldParams) => {
  const onDrop = vi.fn(() => true);
  unregister = paneDropRegistry.register({ target: targetOf({ onDrop }) });
  const view = render(<YieldHarness isYielded={isYielded} onFinish={onFinish} />);
  fireEvent.pointerDown(view.getByTestId('handle'), {
    button: 0,
    clientX: 10,
    clientY: 10,
    pointerId: 1,
  });
  fireEvent.pointerMove(window, { buttons: 1, clientX: 100, clientY: 100, pointerId: 1 });
  return { onDrop };
};

describe('a pane drag that yields to another surface', () => {
  it('draws nothing and drops nothing while the other surface holds the pointer', async () => {
    const onFinish = vi.fn();
    const { onDrop } = yieldSetup({ isYielded: () => true, onFinish });

    expect(paneDragStore.get()).toBeNull();
    await dropAt({ x: 100, y: 100 });

    expect(onDrop).not.toHaveBeenCalled();
    expect(isEnded()).toBe(true);
    expect(onFinish).toHaveBeenCalledTimes(1);
  });

  it('drops as usual when the other surface does not hold the pointer', async () => {
    const onFinish = vi.fn();
    const { onDrop } = yieldSetup({ isYielded: () => false, onFinish });

    expect(paneDragStore.get()).not.toBeNull();
    await dropAt({ x: 100, y: 100 });

    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('tells the other surface when Escape ends the drag', () => {
    const onFinish = vi.fn();
    yieldSetup({ isYielded: () => false, onFinish });

    act(() => {
      window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
    });

    expect(onFinish).toHaveBeenCalledTimes(1);
  });
});
