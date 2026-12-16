// @vitest-environment happy-dom
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dropLiveStore } from '../dropRoom/dropLiveStore';
import { paneDragStore } from '../pane/paneDragStore';
import { paneDropRegistry, type PaneDropTarget } from '../pane/paneDropTarget';
import { usePaneDrag } from '../pane/usePaneDrag';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';

const LEDGER = { x: 0, y: 0, width: 400, height: 300 };
const PAYMENTS = { x: 400, y: 0, width: 400, height: 300 };

const Harness = () => {
  const drag = usePaneDrag();
  return (
    <button
      type="button"
      data-testid="head"
      onKeyDown={(event) => {
        if (event.key === 'Enter') {
          drag.lift({ element: event.currentTarget, id: 'notify-relay', title: 'Notify relay' });
        }
      }}
    >
      head
    </button>
  );
};

type SetupParams = {
  readonly onDrop?: PaneDropTarget['onDrop'];
  readonly isAllowed?: boolean;
};

let unregister: (() => void) | null = null;

const setup = ({ onDrop = vi.fn(() => true), isAllowed = true }: SetupParams = {}) => {
  const target: PaneDropTarget = {
    cells: () => [
      { id: 'ledger-core', rect: LEDGER },
      { id: 'payments-api', rect: PAYMENTS },
    ],
    stage: () => ({ x: 0, y: 0, width: 800, height: 300 }),
    judge: () =>
      isAllowed
        ? { isAllowed: true, label: 'Open beside' }
        : { isAllowed: false, sentence: 'No room' },
    landing: () => null,
    element: () => null,
    onDrop,
  };
  unregister = paneDropRegistry.register({ target });
  const view = render(<Harness />);
  const head = view.getByTestId('head');
  head.getBoundingClientRect = () => new DOMRect(350, 140, 20, 20);
  head.focus();
  fireEvent.keyDown(head, { key: 'Enter' });
  return { onDrop, head };
};

const press = ({ key, isShift = false }: { readonly key: string; readonly isShift?: boolean }) => {
  act(() => {
    fireEvent.keyDown(document.querySelector('[data-testid="head"]') ?? window, {
      key,
      shiftKey: isShift,
    });
  });
};

afterEach(() => {
  cleanup();
  unregister?.();
  unregister = null;
  paneDragStore.set({ view: null });
  dropLiveStore.say({ text: '' });
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
});

describe('a pane lifted with the keyboard', () => {
  it('shows every target as a quiet bar and says how to move', () => {
    setup();

    const view = paneDragStore.get();
    expect(view?.isKeyboard).toBe(true);
    expect(view?.zone).toBeNull();
    expect(view?.marks.length).toBe(8);
    expect(dropLiveStore.get()).toBe(
      'Notify relay lifted. Arrow keys choose a place, Enter drops it, Escape cancels.',
    );
    expect(document.body.getAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe('move');
  });

  it('picks the nearest target in the arrow direction and drops it on Enter', async () => {
    const { onDrop } = setup();

    press({ key: 'ArrowRight' });

    expect(paneDragStore.get()?.zone).toMatchObject({
      kind: 'edge',
      anchorId: 'ledger-core',
      side: 'right',
    });

    await act(async () => {
      fireEvent.keyDown(document.querySelector('[data-testid="head"]') ?? window, { key: 'Enter' });
    });

    expect(onDrop).toHaveBeenCalledTimes(1);
    expect(onDrop).toHaveBeenCalledWith({
      id: 'notify-relay',
      zone: expect.objectContaining({ kind: 'edge', anchorId: 'ledger-core', side: 'right' }),
    });
    expect(paneDragStore.get()).toBeNull();
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('walks the targets with Tab and Shift+Tab', () => {
    setup();

    press({ key: 'Tab' });
    const first = paneDragStore.get()?.zone;
    press({ key: 'Tab' });
    const second = paneDragStore.get()?.zone;
    press({ key: 'Tab', isShift: true });

    expect(second).not.toEqual(first);
    expect(paneDragStore.get()?.zone).toEqual(first);
  });

  it('does not drop on Enter before a target is chosen', async () => {
    const { onDrop } = setup();

    await act(async () => {
      fireEvent.keyDown(document.querySelector('[data-testid="head"]') ?? window, { key: 'Enter' });
    });

    expect(onDrop).not.toHaveBeenCalled();
    expect(paneDragStore.get()).not.toBeNull();
  });

  it('cancels on Escape with no write and returns the focus to the head', () => {
    const { onDrop, head } = setup();
    press({ key: 'ArrowRight' });
    head.blur();

    press({ key: 'Escape' });

    expect(onDrop).not.toHaveBeenCalled();
    expect(paneDragStore.get()).toBeNull();
    expect(document.activeElement).toBe(head);
    expect(dropLiveStore.get()).toBe('Move cancelled.');
  });

  it('says there is no other place when nothing can take it', () => {
    setup({ isAllowed: false });

    expect(paneDragStore.get()).toBeNull();
    expect(dropLiveStore.get()).toBe('There is no other place for Notify relay.');
  });
});
