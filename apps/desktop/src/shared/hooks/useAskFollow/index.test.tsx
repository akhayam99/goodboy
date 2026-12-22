import { useRef } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render } from '@testing-library/react';
import { useAskFollow } from '.';

type HostProps = {
  readonly contentLength: number;
  readonly turnCount: number;
};

const Host = ({ contentLength, turnCount }: HostProps) => {
  const endRef = useRef<HTMLDivElement | null>(null);
  useAskFollow({ endRef, isActive: true, contentLength, turnCount });
  return (
    <div data-testid="scroller" style={{ overflowY: 'auto' }}>
      <div ref={endRef} />
    </div>
  );
};

const stubScroller = ({
  scroller,
  top,
  height = 1000,
}: {
  readonly scroller: HTMLElement;
  readonly top: number;
  readonly height?: number;
}) => {
  Object.defineProperty(scroller, 'scrollHeight', { value: height, configurable: true });
  Object.defineProperty(scroller, 'clientHeight', { value: 300, configurable: true });
  scroller.scrollTop = top;
  scroller.dispatchEvent(new Event('scroll'));
};

type Watch = {
  readonly fire: () => void;
  readonly targets: ReadonlyArray<Element>;
};

const watchResizes = (): Watch => {
  const callbacks: Array<() => void> = [];
  const targets: Element[] = [];
  class FakeResizeObserver {
    constructor(callback: () => void) {
      callbacks.push(callback);
    }
    observe(target: Element) {
      targets.push(target);
    }
    disconnect() {}
    unobserve() {}
  }
  vi.stubGlobal('ResizeObserver', FakeResizeObserver);
  return { fire: () => callbacks.forEach((callback) => callback()), targets };
};

describe('useAskFollow', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    cleanup();
  });

  it('follows the end when the box grows or a row appears, until the reader scrolls up', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const watch = watchResizes();
    const { getByTestId } = render(<Host contentLength={0} turnCount={1} />);
    const scroller = getByTestId('scroller');
    expect(watch.targets).toContain(scroller);
    scrollIntoView.mockClear();

    stubScroller({ scroller, top: 700 });
    watch.fire();
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    stubScroller({ scroller, top: 100 });
    scrollIntoView.mockClear();
    watch.fire();
    expect(scrollIntoView).not.toHaveBeenCalled();
  });

  it('follows the end while the reader sits at the bottom, and stays put after scrolling up', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { rerender, getByTestId } = render(<Host contentLength={0} turnCount={1} />);
    const scroller = getByTestId('scroller');
    scrollIntoView.mockClear();

    stubScroller({ scroller, top: 700 });
    rerender(<Host contentLength={40} turnCount={1} />);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);

    stubScroller({ scroller, top: 100 });
    rerender(<Host contentLength={80} turnCount={1} />);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('stays put after a short scroll up inside the pin slack', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { rerender, getByTestId } = render(<Host contentLength={0} turnCount={1} />);
    const scroller = getByTestId('scroller');

    stubScroller({ scroller, top: 700 });
    stubScroller({ scroller, top: 680 });
    scrollIntoView.mockClear();
    rerender(<Host contentLength={40} turnCount={1} />);
    expect(scrollIntoView).not.toHaveBeenCalled();

    stubScroller({ scroller, top: 700 });
    rerender(<Host contentLength={80} turnCount={1} />);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('follows again when a new question is sent', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { rerender, getByTestId } = render(<Host contentLength={0} turnCount={1} />);
    stubScroller({ scroller: getByTestId('scroller'), top: 100 });
    scrollIntoView.mockClear();

    rerender(<Host contentLength={0} turnCount={2} />);
    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });

  it('keeps following when sending a question shrinks the content and the scroller clamps to zero', () => {
    const scrollIntoView = vi.fn();
    Element.prototype.scrollIntoView = scrollIntoView;
    const { rerender, getByTestId } = render(<Host contentLength={0} turnCount={1} />);
    const scroller = getByTestId('scroller');
    stubScroller({ scroller, top: 700 });

    rerender(<Host contentLength={0} turnCount={2} />);
    stubScroller({ scroller, top: 0, height: 300 });
    scrollIntoView.mockClear();
    rerender(<Host contentLength={40} turnCount={2} />);

    expect(scrollIntoView).toHaveBeenCalledTimes(1);
  });
});
