// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { brandId, type AgentId } from '@goodboy/types';
import { ownSends } from '../../../../store/slices/agentQueue/ownSends';
import { useScrollPin } from './useScrollPin';

type Box = {
  scrollHeight: number;
  scrollTop: number;
  clientHeight: number;
};

type Geometry = {
  readonly box: Box;
  readonly answerTop: number;
  readonly answerHeight: number;
};

type OverflowParams = {
  readonly keys: ReadonlyArray<string>;
};

type OpenParams = Geometry & {
  readonly onRevealOverflow?: (params: OverflowParams) => void;
};

const ANSWER_KEY = 'run-1:text-3';
const observers: Array<() => void> = [];

class FakeResizeObserver {
  private readonly callback: () => void;
  constructor(callback: () => void) {
    this.callback = callback;
  }
  observe(): void {
    observers.push(this.callback);
  }
  disconnect(): void {
    const at = observers.indexOf(this.callback);
    if (at >= 0) {
      observers.splice(at, 1);
    }
  }
}

const growth = (): void => {
  for (const callback of [...observers]) {
    callback();
  }
};

const rect = ({ top, bottom }: { readonly top: number; readonly bottom: number }): DOMRect =>
  DOMRect.fromRect({ x: 0, y: top, width: 0, height: bottom - top });

const domScroller = ({ box, answerTop, answerHeight }: Geometry) => {
  const el = document.createElement('div');
  const content = document.createElement('div');
  content.dataset['scrollContent'] = '';
  el.appendChild(content);
  Object.defineProperty(el, 'scrollHeight', { get: () => box.scrollHeight });
  Object.defineProperty(el, 'clientHeight', { get: () => box.clientHeight });
  Object.defineProperty(el, 'scrollTop', {
    get: () => box.scrollTop,
    set: (value: number) => {
      box.scrollTop = Math.max(0, Math.min(value, box.scrollHeight - box.clientHeight));
    },
  });
  el.getBoundingClientRect = () => rect({ top: 0, bottom: box.clientHeight });
  const answer = document.createElement('div');
  answer.dataset['revealAnswer'] = ANSWER_KEY;
  answer.getBoundingClientRect = () =>
    rect({ top: answerTop - box.scrollTop, bottom: answerTop + answerHeight - box.scrollTop });
  content.appendChild(answer);
  return { el, answer };
};

const openDom = ({ onRevealOverflow, ...geometry }: OpenParams) => {
  const { el, answer } = domScroller(geometry);
  const hook = renderHook(
    ({ key }: { key: string }) =>
      useScrollPin({
        deps: [key],
        agentId: brandId<AgentId>({ value: key }),
        ...(onRevealOverflow !== undefined && { onRevealOverflow }),
      }),
    { initialProps: { key: 'a' } },
  );
  hook.result.current.scrollerRef.current = el;
  hook.rerender({ key: 'b' });
  return { ...hook, el, answer };
};

beforeEach(() => {
  observers.length = 0;
  vi.useFakeTimers({
    toFake: ['requestAnimationFrame', 'cancelAnimationFrame', 'setTimeout', 'clearTimeout'],
  });
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
});

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe('useScrollPin when a row arrives above the last one', () => {
  it('is back at the end before anything else runs', async () => {
    const box = { scrollHeight: 1000, scrollTop: 500, clientHeight: 500 };
    const { answer } = openDom({ box, answerTop: 900, answerHeight: 100 });
    expect(box.scrollTop).toBe(500);

    box.scrollHeight = 1040;
    answer.before(document.createElement('div'));
    await act(async () => {});

    expect(box.scrollTop).toBe(540);
  });

  it('is back at the end when a line above wraps', async () => {
    const box = { scrollHeight: 1000, scrollTop: 500, clientHeight: 500 };
    const { answer } = openDom({ box, answerTop: 900, answerHeight: 100 });
    const line = document.createTextNode('The plan');
    answer.before(line);
    await act(async () => {});

    box.scrollHeight = 1024;
    line.data = 'The plan is ready. Approve it and I start.';
    await act(async () => {});

    expect(box.scrollTop).toBe(524);
  });

  it('leaves a reader who scrolled up where they are', async () => {
    const box = { scrollHeight: 1000, scrollTop: 500, clientHeight: 500 };
    const { answer, result } = openDom({ box, answerTop: 900, answerHeight: 100 });
    act(() => result.current.userInput.onRelease());
    box.scrollTop = 200;

    box.scrollHeight = 1040;
    answer.before(document.createElement('div'));
    await act(async () => {});

    expect(box.scrollTop).toBe(200);
  });
});

describe('useScrollPin answer anchor', () => {
  it('follows the bottom while the answer top is below the top of the view', () => {
    const box = { scrollHeight: 1000, scrollTop: 0, clientHeight: 500 };
    const { result } = openDom({ box, answerTop: 900, answerHeight: 100 });

    box.scrollHeight = 1100;
    act(() => growth());

    expect(box.scrollTop).toBe(600);
    expect(result.current.pinned).toBe(true);
  });

  it('stops at the answer top and shows the jump button instead of chasing the bottom', () => {
    const box = { scrollHeight: 1000, scrollTop: 500, clientHeight: 500 };
    const { result } = openDom({ box, answerTop: 600, answerHeight: 400 });

    box.scrollHeight = 1800;
    act(() => growth());
    act(() => result.current.onScroll());

    expect(box.scrollTop).toBe(544);
    expect(result.current.pinned).toBe(false);

    box.scrollHeight = 2400;
    act(() => growth());
    expect(box.scrollTop).toBe(544);
  });

  it('holds the answer top until the reveal ends, then leaves the reader there', () => {
    const box = { scrollHeight: 1800, scrollTop: 0, clientHeight: 500 };
    const { answer, result } = openDom({ box, answerTop: 600, answerHeight: 400 });
    act(() => growth());
    act(() => result.current.onScroll());
    expect(result.current.pinned).toBe(false);

    answer.remove();
    box.scrollHeight = 2600;
    act(() => growth());

    expect(box.scrollTop).toBe(544);
    expect(result.current.pinned).toBe(false);
  });

  it('shows the rest at once when the written text reaches the bottom of the view', () => {
    const onRevealOverflow = vi.fn();
    const box = { scrollHeight: 1800, scrollTop: 0, clientHeight: 500 };
    openDom({ box, answerTop: 600, answerHeight: 700, onRevealOverflow });

    act(() => growth());

    expect(onRevealOverflow).toHaveBeenCalledWith({ keys: [ANSWER_KEY] });
  });

  it('does not flush while the written text still fits in the view', () => {
    const onRevealOverflow = vi.fn();
    const box = { scrollHeight: 1800, scrollTop: 0, clientHeight: 500 };
    openDom({ box, answerTop: 600, answerHeight: 200, onRevealOverflow });

    act(() => growth());

    expect(onRevealOverflow).not.toHaveBeenCalled();
  });

  it('lets the reader take over: scrolling away stops the hold', () => {
    const box = { scrollHeight: 1800, scrollTop: 0, clientHeight: 500 };
    const { result } = openDom({ box, answerTop: 600, answerHeight: 400 });
    act(() => growth());
    expect(box.scrollTop).toBe(544);

    act(() => result.current.onUserScroll());
    box.scrollTop = 200;
    act(() => result.current.onScroll());
    box.scrollHeight = 2000;
    act(() => growth());

    expect(box.scrollTop).toBe(200);
    expect(result.current.pinned).toBe(false);
  });

  it('keeps the bottom after the jump button, whatever the answer top says', () => {
    const scrollTo = vi.fn();
    const box = { scrollHeight: 1800, scrollTop: 0, clientHeight: 500 };
    const { el, result } = openDom({ box, answerTop: 600, answerHeight: 400 });
    el.scrollTo = scrollTo;
    act(() => growth());
    act(() => result.current.onScroll());
    expect(result.current.pinned).toBe(false);

    act(() => result.current.jumpToLatest());
    expect(scrollTo).toHaveBeenCalledWith({ top: 1800, behavior: 'smooth' });
    box.scrollTop = 1300;
    act(() => result.current.onScroll());
    expect(result.current.pinned).toBe(true);

    box.scrollHeight = 2200;
    act(() => growth());
    expect(box.scrollTop).toBe(2200 - 500);
  });

  it('does not yank a reader who scrolled to the bottom during the reveal back up', () => {
    const box = { scrollHeight: 1800, scrollTop: 0, clientHeight: 500 };
    const { result } = openDom({ box, answerTop: 600, answerHeight: 400 });
    act(() => growth());
    act(() => result.current.onUserScroll());
    box.scrollTop = 1290;
    act(() => result.current.onScroll());
    expect(result.current.pinned).toBe(true);
    act(() => {
      vi.advanceTimersByTime(500);
    });

    box.scrollHeight = 2000;
    act(() => growth());

    expect(box.scrollTop).toBe(1500);
  });
});

type TurnBox = {
  turnTop: number;
  turnHeight: number;
  scrollTop: number;
  clientHeight: number;
};

type TurnKeys = {
  readonly key: string;
  readonly anchorKey: string | null | undefined;
};

const TAIL_FLOOR = 60;
const ANCHOR_TOP = 40;

type TailParams = {
  readonly tail: HTMLElement;
};

type BoxParams = {
  readonly box: TurnBox;
};

const tailPx = ({ tail }: TailParams): number =>
  tail.style.height === '' ? 0 : Number.parseFloat(tail.style.height);

const turnScroller = ({ box }: BoxParams) => {
  const el = document.createElement('div');
  const content = document.createElement('div');
  content.dataset['scrollContent'] = '';
  const turn = document.createElement('div');
  turn.dataset['turn'] = '';
  content.appendChild(turn);
  el.appendChild(content);
  const tail = document.createElement('div');
  tail.style.height = `${TAIL_FLOOR}px`;
  el.appendChild(tail);
  const scrollHeight = () => box.turnTop + box.turnHeight + tailPx({ tail });
  Object.defineProperty(el, 'scrollHeight', { configurable: true, get: scrollHeight });
  Object.defineProperty(el, 'clientHeight', { get: () => box.clientHeight });
  Object.defineProperty(el, 'scrollTop', {
    get: () => box.scrollTop,
    set: (value: number) => {
      box.scrollTop = Math.max(0, Math.min(value, el.scrollHeight - box.clientHeight));
    },
  });
  el.getBoundingClientRect = () => rect({ top: 0, bottom: box.clientHeight });
  turn.getBoundingClientRect = () =>
    rect({
      top: box.turnTop - box.scrollTop,
      bottom: box.turnTop + box.turnHeight - box.scrollTop,
    });
  return { el, tail };
};

const AGENT = brandId<AgentId>({ value: 'agent-ledger-core' });

const INITIAL_KEYS: TurnKeys = { key: 'a', anchorKey: '2026-03-04T09:01:00.000Z' };

const openTurn = ({ box }: BoxParams) => {
  const { el, tail } = turnScroller({ box });
  const hook = renderHook(
    ({ key, anchorKey }: TurnKeys) => useScrollPin({ deps: [key], agentId: AGENT, anchorKey }),
    { initialProps: INITIAL_KEYS },
  );
  hook.result.current.scrollerRef.current = el;
  hook.result.current.tailRef.current = tail;
  hook.rerender({ key: 'b', anchorKey: '2026-03-04T09:01:00.000Z' });
  return { ...hook, el, tail };
};

type SendParams = {
  readonly rerender: (props: TurnKeys) => void;
};

const sendOn = ({ rerender }: SendParams) => {
  ownSends.mark({ agentId: AGENT });
  act(() => rerender({ key: 'c', anchorKey: '2026-03-04T09:02:00.000Z' }));
};

const openCard = () => {
  const card = { above: 100, height: 200 };
  const box = { turnTop: 900, turnHeight: 300, scrollTop: 700, clientHeight: 700 };
  const hook = openTurn({ box });
  const content = hook.el.querySelector<HTMLElement>('[data-scroll-content]');
  if (content === null) {
    throw new Error('the scroller has no content');
  }
  const cardTop = () => box.turnTop + card.above - box.scrollTop;
  content.getBoundingClientRect = () =>
    rect({ top: -box.scrollTop, bottom: box.turnTop + box.turnHeight - box.scrollTop });
  const element = document.createElement('section');
  element.dataset['decision'] = 'question:1';
  element.getBoundingClientRect = () => rect({ top: cardTop(), bottom: cardTop() + card.height });
  content.appendChild(element);
  sendOn({ rerender: hook.rerender });
  return { ...hook, box, card, cardTop };
};

const noticed = (): Promise<void> =>
  new Promise((resolve) => {
    const channel = new MessageChannel();
    channel.port1.onmessage = () => {
      channel.port1.close();
      resolve();
    };
    channel.port2.postMessage(null);
  });

describe('useScrollPin send anchor', () => {
  it('keeps following when rows are swapped and the height ends up the same', async () => {
    const box = { turnTop: 900, turnHeight: 600, scrollTop: 0, clientHeight: 500 };
    const { result, el } = openTurn({ box });
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const end = box.scrollTop;
    expect(end).toBe(1060);

    el.querySelector('[data-turn]')?.append(document.createElement('p'));
    await noticed();
    box.scrollTop = end - 48;
    act(() => result.current.onScroll());

    expect(result.current.pinned).toBe(true);
    expect(box.scrollTop).toBe(end);
  });

  it('puts the sent message 40px under the top and leaves room below it', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, result, tail } = openTurn({ box });

    sendOn({ rerender });

    expect(box.scrollTop).toBe(900 - ANCHOR_TOP);
    expect(tailPx({ tail })).toBe(TAIL_FLOOR + (500 - ANCHOR_TOP - 60 - TAIL_FLOOR));
    expect(result.current.pinned).toBe(false);
    expect(result.current.isBehind).toBe(false);
  });

  it('lands the sent message under a header inset: the content padding of the scroller', () => {
    const inset = 120;
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, el, tail } = openTurn({ box });
    document.body.appendChild(el);
    el.style.paddingTop = `${inset}px`;

    sendOn({ rerender });

    expect(box.scrollTop).toBe(900 - inset);
    expect(tailPx({ tail })).toBe(TAIL_FLOOR + (500 - inset - 60 - TAIL_FLOOR));
  });

  it('keeps the 40px line when the scroller padding is smaller', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, el } = openTurn({ box });
    document.body.appendChild(el);
    el.style.paddingTop = '24px';

    sendOn({ rerender });

    expect(box.scrollTop).toBe(900 - ANCHOR_TOP);
  });

  it('does not anchor the message already there when a session opens', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 0, clientHeight: 500 };
    const { result } = openTurn({ box });

    expect(box.scrollTop).toBe(900 + 60 + TAIL_FLOOR - 500);
    expect(result.current.pinned).toBe(true);
  });

  it('does not follow the reply while it grows, and the room below shrinks with it', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, tail } = openTurn({ box });
    sendOn({ rerender });

    box.turnHeight = 300;
    act(() => growth());

    expect(box.scrollTop).toBe(860);
    expect(tailPx({ tail })).toBe(TAIL_FLOOR + (500 - ANCHOR_TOP - 300 - TAIL_FLOOR));
  });

  it('keeps the floor under the last line once the reply is taller than the view', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, tail } = openTurn({ box });
    sendOn({ rerender });

    box.turnHeight = 900;
    act(() => growth());

    expect(tailPx({ tail })).toBe(TAIL_FLOOR);
    expect(box.scrollTop).toBe(860);
  });

  it('shows the jump state when the reply passes the bottom and jumps to the last line', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, result, el } = openTurn({ box });
    el.scrollTo = vi.fn();
    sendOn({ rerender });
    expect(result.current.isBehind).toBe(false);

    box.turnHeight = 900;
    act(() => growth());
    expect(result.current.isBehind).toBe(true);
    expect(box.scrollTop).toBe(860);

    act(() => result.current.jumpToLatest());
    expect(el.scrollTo).toHaveBeenCalledWith({
      top: box.turnTop + box.turnHeight + TAIL_FLOOR,
      behavior: 'smooth',
    });
  });

  it('shows the jump state when the reader scrolls up away from the bottom', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { result } = openTurn({ box });
    expect(result.current.isBehind).toBe(false);

    act(() => result.current.onUserScroll());
    box.scrollTop = 300;
    act(() => result.current.onScroll());

    expect(result.current.pinned).toBe(false);
    expect(result.current.isBehind).toBe(true);
  });

  it('lets the reader take the view and stops holding the anchor', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, result } = openTurn({ box });
    sendOn({ rerender });

    act(() => result.current.onUserScroll());
    box.scrollTop = 500;
    act(() => result.current.onScroll());
    box.turnHeight = 700;
    act(() => growth());

    expect(box.scrollTop).toBe(500);
    expect(result.current.isHolding()).toBe(false);
  });

  it('drops the room under a short turn on Jump to latest, so the reply is followed again', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, result, el, tail } = openTurn({ box });
    Object.defineProperty(el, 'scrollTo', {
      value: (options: ScrollToOptions) => {
        box.scrollTop = options.top ?? box.scrollTop;
      },
    });
    sendOn({ rerender });
    expect(tailPx({ tail })).toBeGreaterThan(TAIL_FLOOR);

    act(() => result.current.onUserScroll());
    box.scrollTop = 600;
    act(() => result.current.onScroll());
    act(() => result.current.jumpToLatest());
    act(() => result.current.onScroll());

    expect(tailPx({ tail })).toBe(TAIL_FLOOR);
    expect(result.current.pinned).toBe(true);
  });

  it('keeps an open card where it landed when a sentence arrives above it', () => {
    const { box, card, result, cardTop } = openCard();
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    const landed = cardTop();

    card.above += 40;
    box.turnHeight += 40;
    act(() => growth());

    expect(cardTop()).toBe(landed);
    expect(result.current.isBehind).toBe(false);
  });

  it('keeps the sent message in place after a group folds above it', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender, result } = openTurn({ box });
    sendOn({ rerender });
    box.turnTop = 880;
    box.scrollTop = 840;
    act(() => result.current.onScroll());

    box.turnHeight = 900;
    act(() => growth());

    expect(box.scrollTop).toBe(880 - ANCHOR_TOP);
    expect(result.current.pinned).toBe(false);
  });

  it('keeps an open card where it landed when a group folds above the sent message', () => {
    const { box, result, cardTop } = openCard();
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    const landed = cardTop();

    box.turnTop = 880;
    act(() => growth());

    expect(cardTop()).toBe(landed);
  });

  it('keeps an open card where the reader left it', () => {
    const { box, card, result, cardTop } = openCard();
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    act(() => result.current.onUserScroll());
    box.scrollTop -= 60;
    act(() => result.current.onScroll());
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    const left = cardTop();
    expect(left).toBe(200);

    card.above += 40;
    box.turnHeight += 40;
    act(() => growth());
    box.turnHeight += 44;
    act(() => growth());

    expect(cardTop()).toBe(left);
  });

  it.each([
    { name: 'grows', after: { cardHeight: 440 }, top: 140 },
    { name: 'gets shorter', after: { cardHeight: 100 }, top: 140 },
    { name: 'is seen in a shorter view', after: { clientHeight: 400 }, top: 140 },
    { name: 'would be cut by a shorter view', after: { clientHeight: 300 }, top: 100 },
    { name: 'is taller than a shorter view', after: { clientHeight: 190 }, top: -10 },
    { name: 'grows to just under the view', after: { cardHeight: 690 }, top: 10 },
    { name: 'grows taller than the view', after: { cardHeight: 710 }, top: -10 },
    { name: 'gets a sentence above it', after: { sentence: 40 }, top: 140 },
    { name: 'gets a line below it', after: { below: 44 }, top: 140 },
    { name: 'gets a long card below it', after: { below: 600 }, top: 140 },
  ])('keeps an open card still, with its buttons in the view, when it $name', ({ after, top }) => {
    const { box, card, result, cardTop } = openCard();
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    expect(cardTop()).toBe(140);

    card.above += after.sentence ?? 0;
    card.height = after.cardHeight ?? card.height;
    box.turnHeight = card.above + card.height + (after.below ?? 0);
    box.clientHeight = after.clientHeight ?? box.clientHeight;
    act(() => growth());

    expect(cardTop()).toBe(top);
  });

  it('keeps an open card where it landed for a reader who went up and came back', () => {
    const { box, card, result, cardTop } = openCard();
    for (const move of [-300, 300]) {
      act(() => result.current.onUserScroll());
      box.scrollTop += move;
      act(() => result.current.onScroll());
    }
    act(() => {
      vi.advanceTimersByTime(1000);
    });
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    const landed = cardTop();
    expect(landed).toBe(140);

    card.above += 40;
    box.turnHeight += 40;
    act(() => growth());

    expect(cardTop()).toBe(landed);
  });

  it('does not move the card under a scroll when the line below it has gone away', () => {
    const { box, el, result, cardTop } = openCard();
    act(() => result.current.jumpToLatest());
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    box.turnHeight += 200;
    act(() => growth());
    act(() => result.current.onUserScroll());
    el.scrollTop += 2000;
    act(() => result.current.onScroll());
    act(() => {
      vi.advanceTimersByTime(500);
    });
    box.turnHeight -= 200;
    act(() => growth());

    act(() => result.current.onUserScroll());
    box.scrollTop -= 6;
    act(() => result.current.onScroll());
    const left = cardTop();
    act(() => growth());
    el.scrollTop = box.scrollTop;
    expect(cardTop()).toBe(left);

    act(() => {
      vi.advanceTimersByTime(500);
    });
    act(() => growth());
    expect(cardTop()).toBe(left);
  });

  it('keeps an open card still when the line below it goes away', () => {
    const { box, result, cardTop } = openCard();
    box.turnHeight += 44;
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    const landed = cardTop();

    box.turnHeight -= 44;
    act(() => growth());

    expect(cardTop()).toBe(landed);
    expect(result.current.isBehind).toBe(false);
  });

  it('keeps an open card still when a new turn mounts it again', async () => {
    const { box, el, result, cardTop } = openCard();
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    const landed = cardTop();
    const element = el.querySelector<HTMLElement>('[data-decision]');
    const again = element?.cloneNode(true);
    if (element == null || !(again instanceof HTMLElement)) {
      throw new Error('the card is missing');
    }
    again.getBoundingClientRect = element.getBoundingClientRect;

    box.turnTop += 40;
    element.replaceWith(again);
    await act(async () => {});

    expect(cardTop()).toBe(landed);
  });

  it('says there is more when a long card arrives below an open one', () => {
    const { box, result } = openCard();
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    expect(result.current.isBehind).toBe(false);

    box.turnHeight += 600;
    act(() => growth());

    expect(result.current.isBehind).toBe(true);
  });

  it('puts an open card back once the view is as tall as before', () => {
    const { box, result, cardTop } = openCard();
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    box.clientHeight = 400;
    act(() => growth());
    box.clientHeight = 700;
    act(() => growth());

    expect(cardTop()).toBe(140);
  });

  it('gives the room back once the ask is answered', () => {
    const box = { turnTop: 900, turnHeight: 200, scrollTop: 700, clientHeight: 500 };
    const { rerender, result, tail } = openTurn({ box });
    sendOn({ rerender });
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    box.turnHeight = 240;
    act(() => growth());
    act(() => result.current.holdForAsk({ isAskOpen: false }));

    expect(tailPx({ tail })).toBe(500 - ANCHOR_TOP - 240);
  });

  it('leaves an open card in place when a message sent before it is drawn late', () => {
    const box = { turnTop: 900, turnHeight: 300, scrollTop: 700, clientHeight: 700 };
    const { result, rerender } = openTurn({ box });
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-03-04T09:02:03.000Z'));
    act(() => result.current.holdForAsk({ isAskOpen: true }));
    const before = box.scrollTop;

    sendOn({ rerender });

    expect(box.scrollTop).toBe(before);
    expect(result.current.pinned).toBe(true);
  });

  it('goes to a message sent while the card was open', () => {
    const box = { turnTop: 900, turnHeight: 300, scrollTop: 700, clientHeight: 700 };
    const { result, rerender } = openTurn({ box });
    vi.spyOn(Date, 'now').mockReturnValue(Date.parse('2026-03-04T09:01:30.000Z'));
    act(() => result.current.holdForAsk({ isAskOpen: true }));

    sendOn({ rerender });

    expect(box.scrollTop).toBe(900 - ANCHOR_TOP);
    expect(result.current.pinned).toBe(false);
  });

  it('anchors a second send on its own turn', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 700, clientHeight: 500 };
    const { rerender } = openTurn({ box });
    sendOn({ rerender });

    box.turnTop = 1400;
    box.turnHeight = 60;
    ownSends.mark({ agentId: AGENT });
    act(() => rerender({ key: 'd', anchorKey: '2026-03-04T09:03:00.000Z' }));

    expect(box.scrollTop).toBe(1400 - ANCHOR_TOP);
  });

  it('keeps the sent message in place when an agent reports back below it', () => {
    const box = { turnTop: 900, turnHeight: 160, scrollTop: 700, clientHeight: 500 };
    const { rerender, el, tail } = openTurn({ box });
    sendOn({ rerender });
    expect(box.scrollTop).toBe(860);

    const report = { top: 1092, height: 60 };
    const reportTurn = document.createElement('div');
    reportTurn.dataset['turn'] = '';
    reportTurn.getBoundingClientRect = () =>
      rect({ top: report.top - box.scrollTop, bottom: report.top + report.height - box.scrollTop });
    el.querySelector('[data-scroll-content]')?.appendChild(reportTurn);
    Object.defineProperty(el, 'scrollHeight', {
      get: () => report.top + report.height + tailPx({ tail }),
    });
    act(() => growth());

    expect(box.scrollTop).toBe(860);
    expect(el.scrollHeight - el.clientHeight).toBe(860);

    report.height = 900;
    act(() => growth());

    expect(box.scrollTop).toBe(860);
    expect(tailPx({ tail })).toBe(TAIL_FLOOR);
  });

  it('waits for the transcript to be ready before it remembers a message', () => {
    const box = { turnTop: 900, turnHeight: 60, scrollTop: 0, clientHeight: 500 };
    const { rerender } = openTurn({ box });
    act(() => rerender({ key: 'c', anchorKey: undefined }));
    act(() => rerender({ key: 'd', anchorKey: '2026-03-04T09:01:00.000Z' }));

    expect(box.scrollTop).toBe(900 + 60 + TAIL_FLOOR - 500);
  });
});
