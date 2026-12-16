// @vitest-environment happy-dom

import { createRef, useRef } from 'react';
import { act, cleanup, fireEvent, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { DropLiveRegion } from '../dropRoom/DropLiveRegion';
import { DockDropGhost } from '../components/DockDropGhost';
import { DockGrid } from '../components/DockGrid';
import { DrawerFrame } from '../components/DrawerFrame';
import { DockIntakeContext, type DockIntake } from '../dockIntake';
import type { DockGridSpec } from '../dockGridSpec';
import { SPLIT_DRAG_ATTRIBUTE } from '../splitDragAttribute';
import { useDockMoves } from '../useDockMoves';

const RECTS: Readonly<Record<string, DOMRect>> = {
  terminal: new DOMRect(0, 0, 400, 600),
  browser: new DOMRect(412, 0, 400, 600),
};

const GRID = new DOMRect(0, 0, 812, 600);

type HarnessProps = {
  readonly intake: DockIntake;
  readonly onMove: DockGridSpec['onMove'];
  readonly isSwapped?: boolean;
};

const Harness = ({ intake, onMove, isSwapped = false }: HarnessProps) => {
  const rootRef = useRef<HTMLDivElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const terminal = [{ key: 'terminal', sizing: 'side' as const }];
  const browser = [{ key: 'browser', sizing: 'tool' as const }];
  const spec: DockGridSpec = {
    columns: isSwapped ? [browser, terminal] : [terminal, browser],
    focus: 'page',
    onFocus: () => undefined,
    onMove,
  };
  const columns = [
    { width: 400, dragMax: 600, panes: [{ key: 'terminal', weight: 1 }] },
    { width: 400, dragMax: 600, panes: [{ key: 'browser', weight: 1 }] },
  ];
  const moves = useDockMoves({
    rootRef,
    gridRef,
    spec,
    boxes: columns,
    canDrop: () => true,
    boxesOf: () => [
      ...columns,
      { width: 300, dragMax: 600, panes: [{ key: 'pull-request', weight: 1 }] },
    ],
  });
  return (
    <div
      ref={rootRef}
      data-dock-scene=""
      tabIndex={-1}
      onKeyDownCapture={(event) => moves.drag.onKeyDown({ event })}
    >
      <DockIntakeContext.Provider value={moves.intake}>
        <button
          type="button"
          data-testid="card"
          onPointerDown={(event) => moves.drag.startIntake({ event, intake })}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && event.altKey) {
              moves.intake.lift({ intake, element: event.currentTarget });
            }
          }}
        >
          card
        </button>
      </DockIntakeContext.Provider>
      <DockGrid
        gridRef={gridRef}
        spec={spec}
        cell={
          <DrawerFrame title="Panel" onClose={() => undefined}>
            <p>panel</p>
          </DrawerFrame>
        }
        columns={columns}
        handles={[]}
        isFramed
        isFocusShown={false}
        isFloating={false}
        moves={moves}
      />
      {moves.drag.liftedKey === null ? null : <DockDropGhost store={moves.drag.store} />}
      <DropLiveRegion />
    </div>
  );
};

const mount = ({ intake }: { readonly intake: DockIntake }) => {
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
  const onMove = vi.fn();
  const { rerender } = render(<Harness intake={intake} onMove={onMove} />);
  return {
    onMove,
    swap: () => rerender(<Harness intake={intake} onMove={onMove} isSwapped />),
  };
};

const pointer = ({
  type,
  x,
  y,
  isHeld = true,
}: {
  type: string;
  x: number;
  y: number;
  isHeld?: boolean;
}) => {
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

const dragCardTo = async ({ x, y }: { x: number; y: number }) => {
  const card = document.querySelector('[data-testid="card"]');
  if (card === null) {
    throw new Error('the card is drawn');
  }
  fireEvent.pointerDown(card, { clientX: 5, clientY: 5, button: 0, buttons: 1 });
  pointer({ type: 'pointermove', x, y });
  await nextFrame();
};

type IntakeParams = {
  readonly isOpen?: boolean;
};

const intakeOf = ({ isOpen = false }: IntakeParams = {}) => ({
  key: 'pull-request',
  title: 'Pull request',
  isOpen,
  onDrop: vi.fn(),
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  document.body.removeAttribute(SPLIT_DRAG_ATTRIBUTE);
});

describe('dragging a card into the dock', () => {
  it('draws the ghost of the final layout while the pointer is over the dock', async () => {
    mount({ intake: intakeOf() });

    await dragCardTo({ x: 790, y: 300 });

    expect(document.body.getAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe('move');
    expect(document.querySelector('[data-drop-mark="landing"]')).not.toBeNull();
  });

  it('hands the card the target under the pointer on release, and moves nothing itself', async () => {
    const intake = intakeOf();
    const { onMove } = mount({ intake });

    await dragCardTo({ x: 790, y: 300 });
    pointer({ type: 'pointerup', x: 790, y: 300, isHeld: false });

    expect(intake.onDrop).toHaveBeenCalledWith({
      target: { at: 'beside', key: 'browser', side: 'after' },
    });
    expect(onMove).not.toHaveBeenCalled();
    expect(document.body.hasAttribute(SPLIT_DRAG_ATTRIBUTE)).toBe(false);
  });

  it('drops nothing and says why when the dock changed during the drag', async () => {
    const intake = intakeOf();
    const { swap } = mount({ intake });
    await dragCardTo({ x: 790, y: 300 });
    swap();
    pointer({ type: 'pointerup', x: 790, y: 300, isHeld: false });

    expect(intake.onDrop).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain(
      'Pull request did not open. The dock changed while you dragged.',
    );
  });

  it('drops nothing when Escape cancels the drag', async () => {
    const intake = intakeOf();
    mount({ intake });

    await dragCardTo({ x: 790, y: 300 });
    fireEvent.keyDown(document.querySelector('[data-dock-scene]') ?? document.body, {
      key: 'Escape',
    });
    pointer({ type: 'pointerup', x: 790, y: 300, isHeld: false });

    expect(intake.onDrop).not.toHaveBeenCalled();
  });

  it('flashes a tool that is already open instead of placing a copy', async () => {
    const intake = intakeOf({ isOpen: true });
    mount({ intake });

    await dragCardTo({ x: 600, y: 300 });
    pointer({ type: 'pointerup', x: 600, y: 300, isHeld: false });

    expect(intake.onDrop).toHaveBeenCalledWith({ target: null });
  });
});

describe('lifting a card into the dock with the keyboard', () => {
  const lift = () => {
    const card = document.querySelector('[data-testid="card"]');
    if (card === null) {
      throw new Error('the card is drawn');
    }
    const scene = document.querySelector('[data-dock-scene]') ?? document.body;
    fireEvent.keyDown(card, { key: 'Enter', altKey: true });
    return scene;
  };

  it('says how to move it once lifted, with the same words as a panel', () => {
    mount({ intake: intakeOf() });

    lift();

    expect(document.body.textContent).toContain(
      'Pull request lifted. Arrow keys choose a place, Enter drops it, Escape cancels.',
    );
  });

  it('hands the card a target when Enter drops it after an arrow key', async () => {
    const intake = intakeOf();
    mount({ intake });

    const scene = lift();
    fireEvent.keyDown(scene, { key: 'ArrowRight' });
    fireEvent.keyDown(scene, { key: 'Enter' });
    await nextFrame();

    expect(intake.onDrop).toHaveBeenCalledTimes(1);
  });

  it('walks the targets with Tab and Shift+Tab like the arrow keys', async () => {
    const intake = intakeOf();
    mount({ intake });

    const scene = lift();
    fireEvent.keyDown(scene, { key: 'Tab' });
    fireEvent.keyDown(scene, { key: 'Tab', shiftKey: true });
    fireEvent.keyDown(scene, { key: 'Tab' });
    fireEvent.keyDown(scene, { key: 'Enter' });
    await nextFrame();

    expect(intake.onDrop).toHaveBeenCalledTimes(1);
  });

  it('drops nothing and says so when Escape cancels the lift', () => {
    const intake = intakeOf();
    mount({ intake });

    const scene = lift();
    fireEvent.keyDown(scene, { key: 'Escape' });

    expect(intake.onDrop).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('Move of Pull request cancelled.');
  });
});
