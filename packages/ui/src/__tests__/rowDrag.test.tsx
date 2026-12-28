// @vitest-environment happy-dom

import { cleanup, render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createDragPoint } from '../dropRoom/createDragPoint';
import { dragEdgeStepOf } from '../dropRoom/dragEdgeStepOf';
import { dropMarkBoxOf } from '../dropRoom/dropMarkBoxOf';
import { RowLift } from '../dropRoom/RowLift';
import { rowLiftOf } from '../dropRoom/rowLiftOf';
import { rowsMakeRoom } from '../dropRoom/rowsMakeRoom';

const PITCH_PX = 34;

type MotionParams = {
  readonly isReduced: boolean;
};

const setMotion = ({ isReduced }: MotionParams): void => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: isReduced && query.includes('prefers-reduced-motion'),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
};

const animate = vi.fn();

beforeEach(() => {
  setMotion({ isReduced: false });
  animate.mockReset();
  animate.mockImplementation(() => new EventTarget());
  vi.spyOn(HTMLElement.prototype, 'animate').mockImplementation(animate);
  vi.spyOn(Element.prototype, 'getBoundingClientRect').mockImplementation(function (this: Element) {
    const index = Array.from(this.parentElement?.children ?? []).indexOf(this);
    return new DOMRect(8, 100 + index * PITCH_PX, 216, 32);
  });
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

const listOf = (): HTMLElement => {
  const root = document.createElement('div');
  root.innerHTML = ['Harborline', 'Northwind', 'Acme']
    .map((name) => `<button id="${name}" data-row="${name}" data-selected="true">${name}</button>`)
    .join('');
  document.body.append(root);
  return root;
};

const framesOf = (): ReadonlyArray<unknown> => animate.mock.calls.map(([frames]) => frames);

describe('an insert line', () => {
  it('stays as thin as it is given between two rows', () => {
    const rect = { x: 16, y: 161, width: 200, height: 2 };

    expect(
      dropMarkBoxOf({ mark: { kind: 'insert', id: 'a', rect, wash: null }, isArmed: false }),
    ).toEqual(rect);
  });

  it('stands 24px tall in a tab strip', () => {
    const rect = { x: 16, y: 8, width: 2, height: 32 };

    expect(
      dropMarkBoxOf({ mark: { kind: 'insert', id: 'a', rect, wash: null }, isArmed: false }),
    ).toEqual({ x: 16, y: 12, width: 2, height: 24 });
  });
});

describe('rows that make room', () => {
  it('slide from where they were to their new place', async () => {
    const root = listOf();
    const room = rowsMakeRoom({ root, selector: '[data-row]' });

    root.prepend(root.lastElementChild ?? '');
    await vi.waitFor(() => expect(animate).toHaveBeenCalledTimes(3));

    expect(framesOf()).toEqual([
      [{ transform: `translateY(${PITCH_PX * 2}px)` }, { transform: 'translateY(0)' }],
      [{ transform: `translateY(${-PITCH_PX}px)` }, { transform: 'translateY(0)' }],
      [{ transform: `translateY(${-PITCH_PX}px)` }, { transform: 'translateY(0)' }],
    ]);
    room.release();
  });

  it('move in place under reduced motion', async () => {
    setMotion({ isReduced: true });
    const root = listOf();
    const room = rowsMakeRoom({ root, selector: '[data-row]' });
    const heard = vi.fn();
    new MutationObserver(heard).observe(root, { childList: true });

    root.prepend(root.lastElementChild ?? '');
    await vi.waitFor(() => expect(heard).toHaveBeenCalled());

    expect(animate).not.toHaveBeenCalled();
    room.release();
  });
});

describe('the lifted row', () => {
  const mount = () => {
    const element = listOf().querySelector<HTMLElement>('[data-row="Harborline"]');
    if (element === null) {
      throw new Error('the list draws no row');
    }
    const point = createDragPoint();
    point.set({ point: { x: 68, y: 116 } });
    const onSettled = vi.fn();
    const props = {
      source: rowLiftOf({ element, point: point.get() }),
      point,
      word: 'Pin',
      isHidden: false,
      isOffPlace: false,
      settleKey: '',
      findSlot: () => element,
      onSettled,
    };
    const view = render(<RowLift {...props} isSettling={false} />);
    return { point, onSettled, settle: () => view.rerender(<RowLift {...props} isSettling />) };
  };

  const lifted = (): HTMLElement | null => document.querySelector('[data-row-lift]');

  it('is the row itself, without its identity, hidden from a screen reader', () => {
    mount();

    const copy = lifted()?.querySelector('button');
    expect(copy?.textContent).toBe('Harborline');
    expect(copy?.id).toBe('');
    expect(copy?.hasAttribute('data-row')).toBe(false);
    expect(copy?.getAttribute('data-selected')).toBe('true');
    expect(lifted()?.getAttribute('aria-hidden')).toBe('true');
  });

  it('follows the pointer without a render and never left of its column', () => {
    const { point } = mount();

    point.set({ point: { x: 88, y: 216 } });
    expect(lifted()?.style.transform).toBe('translate3d(28px, 200px, 0)');
    point.set({ point: { x: 10, y: 216 } });
    expect(lifted()?.style.transform).toBe('translate3d(8px, 200px, 0)');
  });

  it('drops the word and settles at once under reduced motion', () => {
    setMotion({ isReduced: true });
    const { onSettled, settle } = mount();
    expect(lifted()?.querySelector('[data-row-lift-word]')?.textContent).toBe('Pin');

    settle();

    expect(onSettled).toHaveBeenCalledTimes(1);
    expect(lifted()?.querySelector('[data-row-lift-word]')).toBeNull();
    expect(animate).not.toHaveBeenCalled();
  });
});

describe('scrolling near the ends of a list', () => {
  it('goes up near the top, down near the bottom and rests in the middle', () => {
    const list = { top: 100, bottom: 340 };

    expect(dragEdgeStepOf({ y: 102, ...list })).toBeLessThan(0);
    expect(dragEdgeStepOf({ y: 220, ...list })).toBe(0);
    expect(dragEdgeStepOf({ y: 338, ...list })).toBeGreaterThan(0);
    expect(dragEdgeStepOf({ y: 360, ...list })).toBe(0);
  });
});
