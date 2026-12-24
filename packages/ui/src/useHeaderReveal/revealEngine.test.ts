// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PageScroller } from './headerRevealContext';
import { revealEngine, type RevealEngine } from './revealEngine';

const HEADER_PX = 160;
const VIEW_PX = 600;
const CONTENT_PX = 4000;

const frames: Array<FrameRequestCallback> = [];

const flushFrames = (): void => {
  while (frames.length > 0) {
    frames.splice(0).forEach((callback) => callback(0));
  }
};

const resizeCallbacks: Array<ResizeObserverCallback> = [];
const watchedBoxes = new Map<Element, ResizeObserverBoxOptions | undefined>();

const fireResize = (): void => {
  resizeCallbacks.forEach((callback) => callback([], new FakeResizeObserver(callback)));
};

class FakeResizeObserver implements ResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resizeCallbacks.push(callback);
  }

  observe(target: Element, options?: ResizeObserverOptions) {
    watchedBoxes.set(target, options?.box);
  }

  unobserve() {}

  disconnect() {}
}

beforeEach(() => {
  frames.length = 0;
  resizeCallbacks.length = 0;
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    frames.push(callback);
    return frames.length;
  });
});

afterEach(() => {
  document.body.replaceChildren();
  vi.unstubAllGlobals();
});

type Page = {
  readonly region: HTMLElement;
  readonly header: HTMLElement;
  readonly pinned: HTMLElement;
  readonly body: HTMLElement;
  readonly engine: RevealEngine;
};

const pageOf = (): Page => {
  const region = document.createElement('div');
  const header = document.createElement('div');
  const body = document.createElement('div');
  const pinned = document.createElement('div');
  region.append(pinned, header, body);
  document.body.append(region);
  Object.defineProperty(header, 'offsetHeight', { value: HEADER_PX, configurable: true });
  const engine = revealEngine({
    regionRef: { current: region },
    headerRef: { current: header },
    bodyRef: { current: body },
    pinnedRef: { current: pinned },
  });
  engine.attach();
  return { region, header, pinned, body, engine };
};

type BodyParams = {
  readonly body: HTMLElement;
};

const scrollerOf = ({ body }: BodyParams): PageScroller => {
  const root = document.createElement('div');
  const viewport = document.createElement('div');
  root.append(viewport);
  body.append(root);
  Object.defineProperty(viewport, 'scrollHeight', { value: CONTENT_PX, configurable: true });
  Object.defineProperty(viewport, 'clientHeight', { value: VIEW_PX, configurable: true });
  return { root, viewport };
};

type ScrollParams = {
  readonly viewport: HTMLElement;
  readonly top: number;
};

const wheel = ({ viewport, top }: ScrollParams): void => {
  viewport.dispatchEvent(
    new WheelEvent('wheel', { deltaY: top - viewport.scrollTop, bubbles: true }),
  );
};

const appScroll = ({ viewport, top }: ScrollParams): void => {
  viewport.scrollTop = top;
  viewport.dispatchEvent(new Event('scroll'));
};

const userScroll = ({ viewport, top }: ScrollParams): void => {
  wheel({ viewport, top });
  appScroll({ viewport, top });
};

type RegionParams = {
  readonly region: HTMLElement;
};

const headerState = ({ region }: RegionParams): string | null =>
  region.getAttribute('data-reveal-header');

describe('revealEngine', () => {
  it('hears the pinned head grow by its padding alone, so the page below moves down', () => {
    const { region, pinned } = pageOf();

    expect(watchedBoxes.get(pinned)).toBe('border-box');

    Object.defineProperty(pinned, 'offsetHeight', { value: 78, configurable: true });
    fireResize();
    expect(region.style.getPropertyValue('--reveal-inset')).toBe('78px');
  });

  it('follows a header that grows or shrinks while no scroller is claimed', () => {
    const { region, header } = pageOf();
    expect(region.style.getPropertyValue('--reveal-pad')).toBe(`${HEADER_PX}px`);

    Object.defineProperty(header, 'offsetHeight', { value: HEADER_PX + 72, configurable: true });
    fireResize();
    expect(region.style.getPropertyValue('--reveal-pad')).toBe(`${HEADER_PX + 72}px`);
    expect(region.style.getPropertyValue('--reveal-top')).toBe('0px');

    Object.defineProperty(header, 'offsetHeight', { value: HEADER_PX, configurable: true });
    fireResize();
    expect(region.style.getPropertyValue('--reveal-pad')).toBe(`${HEADER_PX}px`);
  });

  it('follows a header that grows while a scroller drives it and the header is hidden', () => {
    const { region, header, body, engine } = pageOf();
    const scroller = scrollerOf({ body });
    engine.reveal.register(scroller);
    flushFrames();
    userScroll({ viewport: scroller.viewport, top: 800 });
    flushFrames();
    expect(headerState({ region })).toBe('hidden');

    Object.defineProperty(header, 'offsetHeight', { value: HEADER_PX + 72, configurable: true });
    fireResize();
    expect(region.style.getPropertyValue('--reveal-pad')).toBe(`${HEADER_PX + 72}px`);
    expect(region.style.getPropertyValue('--reveal-shift')).toBe(`${HEADER_PX + 72}px`);
  });

  it('adds the pinned overlay to the inset and the header top as it grows', () => {
    const { region, pinned } = pageOf();
    Object.defineProperty(pinned, 'offsetHeight', { value: 40, configurable: true });
    fireResize();
    expect(region.style.getPropertyValue('--reveal-inset')).toBe('40px');
    expect(region.style.getPropertyValue('--reveal-top')).toBe('40px');
  });

  it('marks the region at the top only while its page scroller sits at the top', () => {
    const { region, body, engine } = pageOf();
    const scroller = scrollerOf({ body });
    engine.reveal.register(scroller);
    flushFrames();
    appScroll({ viewport: scroller.viewport, top: 0 });
    expect(region.hasAttribute('data-reveal-top')).toBe(true);

    appScroll({ viewport: scroller.viewport, top: 240 });
    expect(region.hasAttribute('data-reveal-top')).toBe(false);

    appScroll({ viewport: scroller.viewport, top: 0 });
    expect(region.hasAttribute('data-reveal-top')).toBe(true);
  });

  it('drops the settle of a scroller that left before its frames ran', () => {
    const { region, body, engine } = pageOf();
    const first = scrollerOf({ body });
    const release = engine.reveal.register(first);
    userScroll({ viewport: first.viewport, top: 900 });
    expect(headerState({ region })).toBe('hidden');

    release();
    first.root.remove();
    const second = scrollerOf({ body });
    engine.reveal.register(second);
    expect(headerState({ region })).toBe('shown');
    userScroll({ viewport: second.viewport, top: 20 });
    flushFrames();
    userScroll({ viewport: second.viewport, top: 30 });

    expect(headerState({ region })).toBe('hidden');
  });

  it('forgets wheel intent when a scroller registers again', () => {
    const { region, body, engine } = pageOf();
    const scroller = scrollerOf({ body });
    const release = engine.reveal.register(scroller);
    wheel({ viewport: scroller.viewport, top: 900 });

    release();
    engine.reveal.register(scroller);
    appScroll({ viewport: scroller.viewport, top: 900 });

    expect(headerState({ region })).toBe('shown');
  });

  it('forgets a thumb drag when a scroller registers again', () => {
    const { region, body, engine } = pageOf();
    const scroller = scrollerOf({ body });
    const release = engine.reveal.register(scroller);
    scroller.root.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));

    release();
    engine.reveal.register(scroller);
    appScroll({ viewport: scroller.viewport, top: 900 });
    window.dispatchEvent(new PointerEvent('pointerup'));

    expect(headerState({ region })).toBe('shown');
  });

  it('keeps the first scroller of the body as the only one that drives the header', () => {
    const { region, body, engine } = pageOf();
    const page = scrollerOf({ body });
    const rail = scrollerOf({ body });
    engine.reveal.register(page);
    const releaseRail = engine.reveal.register(rail);

    userScroll({ viewport: rail.viewport, top: 900 });
    expect(headerState({ region })).toBe('shown');
    releaseRail();
    userScroll({ viewport: page.viewport, top: 900 });

    expect(headerState({ region })).toBe('hidden');
  });
});

type Lanes = Page & {
  readonly short: PageScroller;
  readonly review: PageScroller;
  readonly done: PageScroller;
  readonly releases: ReadonlyArray<() => void>;
};

const lanesOf = (): Lanes => {
  const region = document.createElement('div');
  const header = document.createElement('div');
  const body = document.createElement('div');
  region.append(header, body);
  document.body.append(region);
  Object.defineProperty(header, 'offsetHeight', { value: HEADER_PX, configurable: true });
  const engine = revealEngine({
    regionRef: { current: region },
    headerRef: { current: header },
    bodyRef: { current: body },
    hasLanes: true,
  });
  engine.attach();
  const short = scrollerOf({ body });
  Object.defineProperty(short.viewport, 'scrollHeight', { value: VIEW_PX, configurable: true });
  const review = scrollerOf({ body });
  const done = scrollerOf({ body });
  const releases = [short, review, done].map((lane) => engine.reveal.register(lane));
  return { region, header, pinned: header, body, engine, short, review, done, releases };
};

describe('revealEngine with lanes', () => {
  it('hides on the lane the reader scrolls and shows on a scroll up in another lane', () => {
    const { region, review, done } = lanesOf();
    appScroll({ viewport: review.viewport, top: 600 });
    expect(headerState({ region })).toBe('shown');

    userScroll({ viewport: done.viewport, top: 900 });
    flushFrames();
    expect(headerState({ region })).toBe('hidden');

    userScroll({ viewport: review.viewport, top: 590 });

    expect(headerState({ region })).toBe('shown');
  });

  it('never strands the header hidden when the reader moves to a lane with no room', () => {
    const { region, short, done } = lanesOf();
    userScroll({ viewport: done.viewport, top: 900 });
    flushFrames();
    expect(headerState({ region })).toBe('hidden');

    wheel({ viewport: short.viewport, top: 40 });

    expect(headerState({ region })).toBe('shown');
  });

  it('ignores a scroll the app makes in a lane the reader is not in', () => {
    const { region, review, done } = lanesOf();
    userScroll({ viewport: done.viewport, top: 900 });
    flushFrames();

    appScroll({ viewport: review.viewport, top: 20 });
    userScroll({ viewport: done.viewport, top: 1000 });

    expect(headerState({ region })).toBe('hidden');
  });

  it('hands the header to a remaining lane when the leading lane leaves', () => {
    const { region, done, review, releases } = lanesOf();
    userScroll({ viewport: done.viewport, top: 900 });
    flushFrames();
    expect(headerState({ region })).toBe('hidden');

    releases[2]?.();
    done.root.remove();
    userScroll({ viewport: review.viewport, top: 900 });

    expect(headerState({ region })).toBe('hidden');
  });
});
