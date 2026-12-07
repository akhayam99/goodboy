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

class FakeResizeObserver implements ResizeObserver {
  observe() {}

  unobserve() {}

  disconnect() {}
}

beforeEach(() => {
  frames.length = 0;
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
  readonly body: HTMLElement;
  readonly engine: RevealEngine;
};

const pageOf = (): Page => {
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
  });
  engine.attach();
  return { region, body, engine };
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
  return { region, body, engine, short, review, done, releases };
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

const FOLD_ROOM_PX = 60;

type Folding = Page & {
  readonly head: HTMLElement;
  readonly stop: HTMLButtonElement;
  readonly scroller: PageScroller;
  readonly detach: () => void;
};

const foldingOf = (): Folding => {
  const head = document.createElement('div');
  const stop = document.createElement('button');
  stop.textContent = 'Stop run';
  head.append(stop);
  const region = document.createElement('div');
  const header = document.createElement('div');
  const body = document.createElement('div');
  region.append(header, body);
  document.body.append(head, region);
  const engine = revealEngine({
    regionRef: { current: region },
    headerRef: { current: header },
    bodyRef: { current: body },
    fold: {
      headRef: { current: head },
      roomOf: () => FOLD_ROOM_PX,
      setFolded: ({ isFolded }) =>
        head.setAttribute('data-head-fold', isFolded ? 'folded' : 'open'),
    },
  });
  const detach = engine.attach();
  const scroller = scrollerOf({ body });
  engine.reveal.register(scroller);
  return { region, body, engine, head, stop, scroller, detach };
};

type HeadParams = {
  readonly head: HTMLElement;
};

const foldOf = ({ head }: HeadParams): string | null => head.getAttribute('data-head-fold');

describe('revealEngine with a head that folds', () => {
  it('folds the head after 24px down and opens it after 8px up', () => {
    const { head, scroller } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 20 });
    expect(foldOf({ head })).toBe('open');

    userScroll({ viewport: scroller.viewport, top: 30 });
    expect(foldOf({ head })).toBe('folded');
    flushFrames();

    userScroll({ viewport: scroller.viewport, top: 25 });
    expect(foldOf({ head })).toBe('folded');
    userScroll({ viewport: scroller.viewport, top: 22 });

    expect(foldOf({ head })).toBe('open');
  });

  it('opens the head at the top of the page', () => {
    const { head, scroller } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 900 });
    flushFrames();
    expect(foldOf({ head })).toBe('folded');

    appScroll({ viewport: scroller.viewport, top: 0 });

    expect(foldOf({ head })).toBe('open');
  });

  it('opens the head when a click lands on the folded row, not on its buttons', () => {
    const { head, stop, scroller } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 900 });
    flushFrames();

    stop.click();
    expect(foldOf({ head })).toBe('folded');
    head.click();

    expect(foldOf({ head })).toBe('open');
  });

  it('opens the head when keyboard focus lands inside it', () => {
    const { head, stop, scroller } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 900 });
    flushFrames();

    vi.spyOn(stop, 'matches').mockReturnValue(true);
    stop.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));

    expect(foldOf({ head })).toBe('open');
  });

  it('opens the head on a reset, the way a tab change does', () => {
    const { head, scroller, engine } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 900 });
    flushFrames();

    engine.reset();

    expect(foldOf({ head })).toBe('open');
  });

  it('keeps the head open while less than its fold room is left to scroll', () => {
    const { head, scroller } = foldingOf();
    const end = CONTENT_PX - VIEW_PX;

    userScroll({ viewport: scroller.viewport, top: end - FOLD_ROOM_PX + 10 });

    expect(foldOf({ head })).toBe('open');
  });

  it('keeps a reader pinned to the end in place and folded while the app follows new lines', () => {
    const { head, scroller } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 900 });
    flushFrames();
    const end = CONTENT_PX - VIEW_PX;

    appScroll({ viewport: scroller.viewport, top: end });
    flushFrames();

    expect(scroller.viewport.scrollTop).toBe(end);
    expect(foldOf({ head })).toBe('folded');
  });

  it('never lets a page kept behind an inert layer fold the head', () => {
    const { head, region, scroller, engine } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 900 });
    flushFrames();
    head.setAttribute('data-head-fold', 'open');

    region.setAttribute('inert', '');
    engine.reset();
    userScroll({ viewport: scroller.viewport, top: 1000 });
    flushFrames();

    expect(foldOf({ head })).toBe('open');
  });

  it('opens the head when the page leaves', () => {
    const { head, scroller, detach } = foldingOf();
    userScroll({ viewport: scroller.viewport, top: 900 });
    flushFrames();

    detach();

    expect(foldOf({ head })).toBe('open');
  });
});
