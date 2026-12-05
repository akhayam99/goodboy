// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render } from '@testing-library/react';
import { useRef } from 'react';
import { useScrollAnchor } from '.';

type Layout = {
  heights: number[];
  scrollTop: number;
  viewportTop?: number;
  writes?: number;
};

type HarnessProps = {
  readonly layout: Layout;
  readonly shouldHold?: () => boolean;
  readonly isTopTracked?: boolean;
  readonly onRowMeasured?: (params: { readonly key: string; readonly px: number }) => void;
  readonly onSuspend?: (suspend: () => void) => void;
};

const VIEWPORT_HEIGHT = 300;
let resizeCallback: ResizeObserverCallback | null = null;
let fakeObserver: FakeResizeObserver | null = null;
const observedTargets = new Set<Element>();

class FakeResizeObserver {
  constructor(callback: ResizeObserverCallback) {
    resizeCallback = callback;
    fakeObserver = this;
  }
  observe(target: Element) {
    observedTargets.add(target);
  }
  unobserve(target: Element) {
    observedTargets.delete(target);
  }
  disconnect() {
    observedTargets.clear();
  }
}

type RectParams = {
  readonly top: number;
  readonly height: number;
};

type RowParams = {
  readonly index: number;
};

type ResizeParams = {
  readonly entries: ReadonlyArray<Element>;
};

type ScrollParams = {
  readonly viewport: HTMLElement;
};

const rectOf = ({ top, height }: RectParams): DOMRect =>
  DOMRect.fromRect({ x: 0, y: top, width: 0, height });

const Harness = ({ layout, shouldHold, isTopTracked, onRowMeasured, onSuspend }: HarnessProps) => {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const setViewport = (node: HTMLDivElement | null) => {
    viewportRef.current = node;
    if (node === null) {
      return;
    }
    Object.defineProperty(node, 'scrollTop', {
      configurable: true,
      get: () => layout.scrollTop,
      set: (value: number) => {
        layout.writes = (layout.writes ?? 0) + 1;
        layout.scrollTop = value;
      },
    });
    node.getBoundingClientRect = () =>
      rectOf({ top: layout.viewportTop ?? 0, height: VIEWPORT_HEIGHT });
  };
  const setRow =
    ({ index }: RowParams) =>
    (node: HTMLLIElement | null) => {
      if (node === null) {
        return;
      }
      node.getBoundingClientRect = () => {
        const top = layout.heights.slice(0, index).reduce((sum, height) => sum + height, 0);
        return rectOf({
          top: (layout.viewportTop ?? 0) + top - layout.scrollTop,
          height: layout.heights[index] ?? 0,
        });
      };
    };
  const { suspend } = useScrollAnchor({
    viewportRef,
    rowSelector: '[data-rows] > li',
    ...(shouldHold !== undefined && { shouldHold }),
    ...(isTopTracked !== undefined && { isTopTracked }),
    ...(onRowMeasured !== undefined && { onRowMeasured }),
  });
  onSuspend?.(suspend);
  return (
    <div>
      <div ref={setViewport} data-testid="viewport">
        <ul data-rows>
          {layout.heights.map((_, index) => (
            <li key={index} ref={setRow({ index })} data-anchor-key={`row-${index}`} />
          ))}
        </ul>
      </div>
      <div data-testid="thumb" />
    </div>
  );
};

const resizeRows = ({ entries }: ResizeParams) => {
  act(() => {
    if (resizeCallback === null || fakeObserver === null) {
      return;
    }
    const observed: ResizeObserverEntry[] = entries.map((target) => {
      const contentRect = target.getBoundingClientRect();
      const size: ResizeObserverSize = { blockSize: contentRect.height, inlineSize: 0 };
      return {
        target,
        contentRect,
        borderBoxSize: [size],
        contentBoxSize: [size],
        devicePixelContentBoxSize: [size],
      };
    });
    resizeCallback(observed, fakeObserver);
  });
};

const GESTURE_IDLE_MS = 200;

const scroll = ({ viewport }: ScrollParams) => {
  act(() => {
    viewport.dispatchEvent(new Event('scroll'));
  });
};

const scrollAndSettle = ({ viewport }: ScrollParams) => {
  scroll({ viewport });
  act(() => {
    vi.advanceTimersByTime(GESTURE_IDLE_MS);
  });
};

beforeEach(() => {
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  });
});

afterEach(() => {
  cleanup();
  resizeCallback = null;
  fakeObserver = null;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('useScrollAnchor', () => {
  it('turns css anchoring off so a Chromium webview never compensates twice', () => {
    const layout = { heights: [100, 100], scrollTop: 0 };
    const { getByTestId } = render(<Harness layout={layout} />);
    expect(getByTestId('viewport').style.overflowAnchor).toBe('none');
  });

  it('keeps the row under the reader still when a row above grows', () => {
    const layout = { heights: [100, 100, 100, 100], scrollTop: 250 };
    const { getByTestId, container } = render(<Harness layout={layout} />);
    scrollAndSettle({ viewport: getByTestId('viewport') });

    layout.heights[0] = 400;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });

    expect(layout.scrollTop).toBe(550);
  });

  it('keeps the reader still while rows above swap their estimates for measured heights at once', () => {
    const layout = { heights: [200, 72, 72, 344, 100, 100], scrollTop: 700 };
    const { getByTestId, container } = render(<Harness layout={layout} />);
    scrollAndSettle({ viewport: getByTestId('viewport') });
    const rows = container.querySelectorAll('li');
    const anchorTop = rows[4]!.getBoundingClientRect().top;

    layout.heights[1] = 240;
    layout.heights[2] = 40;
    layout.heights[3] = 300;
    resizeRows({ entries: [rows[1]!, rows[2]!, rows[3]!] });

    expect(layout.scrollTop).toBe(792);
    expect(rows[4]!.getBoundingClientRect().top).toBe(anchorTop);
  });

  it('scrolls up by the shrink of a collapsed cluster above', () => {
    const layout = { heights: [400, 100, 100, 100], scrollTop: 450 };
    const { getByTestId, container } = render(<Harness layout={layout} />);
    scrollAndSettle({ viewport: getByTestId('viewport') });

    layout.heights[0] = 32;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });

    expect(layout.scrollTop).toBe(82);
  });

  it('leaves the view alone while the bottom pin holds it', () => {
    const layout = { heights: [100, 100, 100, 100], scrollTop: 250 };
    const { getByTestId, container } = render(<Harness layout={layout} shouldHold={() => true} />);
    scrollAndSettle({ viewport: getByTestId('viewport') });

    layout.heights[0] = 400;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });

    expect(layout.scrollTop).toBe(250);
  });

  it('never compensates during a thumb drag, then anchors again once the drag settles', () => {
    const layout = { heights: [100, 100, 100, 100], scrollTop: 250 };
    const { getByTestId, container } = render(<Harness layout={layout} />);
    const viewport = getByTestId('viewport');
    scrollAndSettle({ viewport });

    act(() => {
      getByTestId('thumb').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    });
    layout.heights[0] = 120;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });
    expect(layout.scrollTop).toBe(250);

    act(() => {
      window.dispatchEvent(new PointerEvent('pointerup'));
      vi.advanceTimersByTime(200);
    });
    layout.heights[0] = 220;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });
    expect(layout.scrollTop).toBe(350);
  });

  it('stands down for a programmatic scroll until the next wheel', () => {
    const layout = { heights: [100, 100, 100, 100], scrollTop: 250 };
    let suspend: (() => void) | null = null;
    const { getByTestId, container } = render(
      <Harness
        layout={layout}
        onSuspend={(next) => {
          suspend = next;
        }}
      />,
    );
    const viewport = getByTestId('viewport');
    scrollAndSettle({ viewport });
    act(() => suspend?.());

    layout.heights[0] = 120;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });
    expect(layout.scrollTop).toBe(250);

    act(() => {
      viewport.dispatchEvent(new Event('wheel'));
      vi.advanceTimersByTime(GESTURE_IDLE_MS);
    });
    layout.heights[0] = 170;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });
    expect(layout.scrollTop).toBe(300);
  });

  it('keeps the text still when the box above pushes the viewport down', () => {
    const layout = { heights: [100, 100, 100, 100], scrollTop: 120, viewportTop: 160 };
    const { getByTestId, container } = render(<Harness layout={layout} isTopTracked />);
    const viewport = getByTestId('viewport');
    const row = container.querySelectorAll('li')[2]!;
    scrollAndSettle({ viewport });
    const readAt = row.getBoundingClientRect().top;

    layout.viewportTop = 208;
    resizeRows({ entries: [viewport] });

    expect(layout.scrollTop).toBe(168);
    expect(row.getBoundingClientRect().top).toBe(readAt);

    layout.viewportTop = 160;
    resizeRows({ entries: [viewport] });

    expect(layout.scrollTop).toBe(120);
    expect(row.getBoundingClientRect().top).toBe(readAt);
  });

  it('leaves a viewport that moved alone unless its top is tracked', () => {
    const layout = { heights: [100, 100, 100, 100], scrollTop: 120, viewportTop: 160 };
    const { getByTestId } = render(<Harness layout={layout} />);
    const viewport = getByTestId('viewport');
    scrollAndSettle({ viewport });

    layout.viewportTop = 208;
    resizeRows({ entries: [viewport] });

    expect(layout.scrollTop).toBe(120);
  });

  it('lets the bottom pin follow the latest when the viewport moves', () => {
    const layout = { heights: [100, 100, 100, 100], scrollTop: 120, viewportTop: 160 };
    const { getByTestId } = render(
      <Harness layout={layout} isTopTracked shouldHold={() => true} />,
    );
    const viewport = getByTestId('viewport');
    scrollAndSettle({ viewport });

    layout.viewportTop = 208;
    resizeRows({ entries: [viewport] });

    expect(layout.scrollTop).toBe(120);
  });

  it('queues the shifts of a live fling and writes scrollTop once when it idles', () => {
    const layout: Layout = { heights: [100, 100, 100, 100, 100], scrollTop: 450, writes: 0 };
    const { getByTestId, container } = render(<Harness layout={layout} />);
    const viewport = getByTestId('viewport');
    const rows = container.querySelectorAll('li');
    scrollAndSettle({ viewport });

    act(() => {
      viewport.dispatchEvent(new Event('wheel'));
    });
    layout.scrollTop = 400;
    scroll({ viewport });
    layout.heights[0] = 160;
    resizeRows({ entries: [rows[0]!] });
    act(() => {
      vi.advanceTimersByTime(40);
    });
    layout.scrollTop = 330;
    scroll({ viewport });
    layout.heights[1] = 130;
    resizeRows({ entries: [rows[1]!] });

    expect(layout.writes).toBe(0);
    expect(layout.scrollTop).toBe(330);

    act(() => {
      vi.advanceTimersByTime(GESTURE_IDLE_MS);
    });

    expect(layout.writes).toBe(1);
    expect(layout.scrollTop).toBe(420);
  });

  it('drops a queued shift when the bottom pin takes the view before the fling idles', () => {
    const layout: Layout = { heights: [100, 100, 100, 100], scrollTop: 250, writes: 0 };
    let isPinned = false;
    const { getByTestId, container } = render(
      <Harness layout={layout} shouldHold={() => isPinned} />,
    );
    const viewport = getByTestId('viewport');
    scrollAndSettle({ viewport });

    act(() => {
      viewport.dispatchEvent(new Event('wheel'));
    });
    layout.heights[0] = 160;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });
    isPinned = true;
    act(() => {
      vi.advanceTimersByTime(GESTURE_IDLE_MS);
    });

    expect(layout.writes).toBe(0);
    expect(layout.scrollTop).toBe(250);
  });

  it('does not take its own write for a gesture', () => {
    const layout: Layout = { heights: [100, 100, 100, 100], scrollTop: 250, writes: 0 };
    const { getByTestId, container } = render(<Harness layout={layout} />);
    const viewport = getByTestId('viewport');
    scrollAndSettle({ viewport });

    layout.heights[0] = 160;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });
    scroll({ viewport });
    layout.heights[0] = 200;
    resizeRows({ entries: [container.querySelectorAll('li')[0]!] });

    expect(layout.writes).toBe(2);
    expect(layout.scrollTop).toBe(350);
  });

  it('watches a row that arrives after mount, once per frame', async () => {
    const layout = { heights: [100, 100], scrollTop: 0 };
    const { container, rerender } = render(<Harness layout={layout} />);
    expect(observedTargets.size).toBe(3);

    layout.heights = [100, 100, 100];
    rerender(<Harness layout={layout} />);
    await act(async () => {
      await Promise.resolve();
      vi.advanceTimersByTime(20);
    });

    expect(observedTargets.has(container.querySelectorAll('li')[2]!)).toBe(true);
  });

  it('reports the measured height of each keyed row', () => {
    const layout = { heights: [120, 80], scrollTop: 0 };
    const onRowMeasured = vi.fn();
    const { container } = render(<Harness layout={layout} onRowMeasured={onRowMeasured} />);

    resizeRows({ entries: [...container.querySelectorAll('li')] });

    expect(onRowMeasured).toHaveBeenCalledWith({ key: 'row-0', px: 120 });
    expect(onRowMeasured).toHaveBeenCalledWith({ key: 'row-1', px: 80 });
  });
});
