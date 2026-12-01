// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../../store/storyHarness')).tauriEventModuleMock(),
);

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import {
  installFakeResizeObserver,
  type FakeResizeObservers,
} from '../../../../../test/fakeResizeObserver';
import { CalendarCard } from './index';

const PAGE = { left: 0, top: 0, width: 900, height: 600 };
const MEETING = { left: 100, top: 560, width: 120, height: 40 };

type RectParams = {
  readonly box: { left: number; top: number; width: number; height: number };
};

const rectOf = ({ box }: RectParams): DOMRect =>
  new DOMRect(box.left, box.top, box.width, box.height);

let contentHeight = 100;
let observers: FakeResizeObservers;
let anchorRect: ReturnType<typeof vi.fn<() => DOMRect>>;
let boundsElement: HTMLElement;
let frames: Map<number, FrameRequestCallback>;
let nextFrame = 1;

type ShownParams = {
  readonly element: HTMLElement;
};

type GrowParams = {
  readonly height: number;
};

const isViewport = ({ element }: ShownParams): boolean =>
  element.parentElement?.parentElement?.getAttribute('role') === 'dialog' &&
  element.previousElementSibling === null;

const shownOf = ({ element }: ShownParams): number => {
  const card = element.closest<HTMLElement>('[role="dialog"]');
  const cap = Number.parseFloat(card?.style.maxHeight ?? '');
  return Number.isNaN(cap) ? contentHeight : Math.min(contentHeight, cap);
};

const stubGeometry = (): void => {
  Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return this.getAttribute('role') === 'dialog' ? shownOf({ element: this }) : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'clientHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return isViewport({ element: this }) ? shownOf({ element: this }) : 0;
    },
  });
  Object.defineProperty(HTMLElement.prototype, 'scrollHeight', {
    configurable: true,
    get(this: HTMLElement) {
      return isViewport({ element: this }) ? contentHeight : 0;
    },
  });
};

const unstubGeometry = (): void => {
  Reflect.deleteProperty(HTMLElement.prototype, 'offsetHeight');
  Reflect.deleteProperty(HTMLElement.prototype, 'clientHeight');
  Reflect.deleteProperty(HTMLElement.prototype, 'scrollHeight');
};

const openCard = (): HTMLElement => {
  const bounds = document.createElement('div');
  const anchor = document.createElement('button');
  boundsElement = bounds;
  anchorRect = vi.fn(() => rectOf({ box: MEETING }));
  bounds.getBoundingClientRect = () => rectOf({ box: PAGE });
  anchor.getBoundingClientRect = anchorRect;
  document.body.append(bounds, anchor);
  render(
    <CalendarCard anchor={anchor} boundsRef={{ current: bounds }} label="Event" onClose={vi.fn()}>
      <p>Northwind sync</p>
    </CalendarCard>,
    { container: bounds },
  );
  return screen.getByRole('dialog', { name: 'Event' });
};

const growTo = ({ height }: GrowParams): void => {
  contentHeight = height;
  act(() => {
    observers.resizeAll();
  });
};

const flushFrames = (): void => {
  act(() => {
    const pending = [...frames.values()];
    frames.clear();
    pending.forEach((callback) => callback(0));
  });
};

const scrollOn = ({ element }: ShownParams): void => {
  element.dispatchEvent(new Event('scroll'));
};

beforeEach(() => {
  contentHeight = 100;
  frames = new Map();
  nextFrame = 1;
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    const id = nextFrame;
    nextFrame += 1;
    frames.set(id, callback);
    return id;
  });
  vi.stubGlobal('cancelAnimationFrame', (id: number) => {
    frames.delete(id);
  });
  observers = installFakeResizeObserver();
  stubGeometry();
  vi.spyOn(window, 'innerWidth', 'get').mockReturnValue(1200);
  vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(800);
});

afterEach(() => {
  cleanup();
  document.body.replaceChildren();
  unstubGeometry();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('CalendarCard placement', () => {
  it('opens beside a meeting at the bottom of the page and ends above its edge', () => {
    const card = openCard();

    expect(card.style.left).toBe('228px');
    expect(card.style.top).toBe('488px');
  });

  it('measures again when its content grows after it opened', () => {
    const card = openCard();
    expect(card.style.top).toBe('488px');

    growTo({ height: 300 });

    expect(card.style.top).toBe('288px');
    expect(card.style.maxHeight).toBe('576px');
  });

  it('clamps a card taller than the page to the page with its own scroll', () => {
    const card = openCard();

    growTo({ height: 900 });

    expect(card.style.top).toBe('12px');
    expect(card.style.maxHeight).toBe('576px');
  });

  it('measures the natural height again once the page grows back', () => {
    const card = openCard();
    growTo({ height: 900 });
    expect(card.style.maxHeight).toBe('576px');

    growTo({ height: 200 });

    expect(card.style.top).toBe('388px');
  });

  it('places the card against what is visible, not the whole page', () => {
    const card = openCard();
    vi.spyOn(window, 'innerHeight', 'get').mockReturnValue(400);

    act(() => {
      window.dispatchEvent(new Event('resize'));
    });

    expect(Number.parseFloat(card.style.top) + 100).toBeLessThanOrEqual(400 - 12);
  });

  it('measures once per frame however many scrolls land in it', () => {
    openCard();
    anchorRect.mockClear();

    scrollOn({ element: boundsElement });
    scrollOn({ element: boundsElement });
    scrollOn({ element: boundsElement });
    expect(anchorRect).not.toHaveBeenCalled();
    flushFrames();

    expect(anchorRect).toHaveBeenCalledTimes(1);
  });

  it('ignores a scroll inside the card and measures a scroll of the page', () => {
    const card = openCard();
    anchorRect.mockClear();

    scrollOn({ element: card });
    flushFrames();
    expect(anchorRect).not.toHaveBeenCalled();

    scrollOn({ element: boundsElement });
    flushFrames();
    expect(anchorRect).toHaveBeenCalledTimes(1);
  });

  it('ignores a scroll of an element unrelated to the page', () => {
    openCard();
    anchorRect.mockClear();
    const sidebar = document.createElement('aside');
    document.body.append(sidebar);

    scrollOn({ element: sidebar });
    flushFrames();

    expect(anchorRect).not.toHaveBeenCalled();
  });

  it('releases its observers, listeners and pending frame when it closes', () => {
    openCard();
    expect(observers.observedCount()).toBeGreaterThanOrEqual(2);
    scrollOn({ element: boundsElement });
    anchorRect.mockClear();

    cleanup();

    expect(observers.observedCount()).toBe(0);
    scrollOn({ element: boundsElement });
    window.dispatchEvent(new Event('resize'));
    flushFrames();
    expect(anchorRect).not.toHaveBeenCalled();
  });
});
