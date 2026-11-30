// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { useElementWidth } from '.';

const Probe = () => {
  const { ref, width } = useElementWidth();
  return (
    <div ref={ref} data-testid="probe">
      {String(width)}
    </div>
  );
};

const rectOf = ({ width }: { readonly width: number }): DOMRect => new DOMRect(0, 0, width, 10);

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe('useElementWidth', () => {
  it('reads the width on the first paint, without waiting for a resize callback', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      rectOf({ width: 1098 }),
    );

    render(<Probe />);

    expect(screen.getByTestId('probe').textContent).toBe('1098');
  });

  it('reads the width again when a transition or an animation ends', () => {
    vi.stubGlobal('ResizeObserver', undefined);
    const rect = vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect');
    rect.mockReturnValue(rectOf({ width: 1098 }));

    render(<Probe />);
    expect(screen.getByTestId('probe').textContent).toBe('1098');

    rect.mockReturnValue(rectOf({ width: 698 }));
    act(() => {
      document.body.dispatchEvent(new Event('transitionend', { bubbles: true }));
    });
    expect(screen.getByTestId('probe').textContent).toBe('698');

    rect.mockReturnValue(rectOf({ width: 640 }));
    act(() => {
      document.body.dispatchEvent(new Event('animationend', { bubbles: true }));
    });
    expect(screen.getByTestId('probe').textContent).toBe('640');
  });

  it('stays unmeasured when the element has no layout', () => {
    vi.stubGlobal('ResizeObserver', undefined);

    render(<Probe />);

    expect(screen.getByTestId('probe').textContent).toBe('null');
  });

  it('follows the resize callback after the first read', () => {
    const callbacks: Array<ResizeObserverCallback> = [];
    const observer = { observe: vi.fn(), unobserve: vi.fn(), disconnect: vi.fn() };
    vi.stubGlobal(
      'ResizeObserver',
      vi.fn(function Observer(callback: ResizeObserverCallback) {
        callbacks.push(callback);
        return observer;
      }),
    );
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      rectOf({ width: 900 }),
    );

    render(<Probe />);
    expect(screen.getByTestId('probe').textContent).toBe('900');

    const [callback] = callbacks;
    const entry = {
      target: document.body,
      contentRect: rectOf({ width: 748 }),
      borderBoxSize: [],
      contentBoxSize: [],
      devicePixelContentBoxSize: [],
    } satisfies ResizeObserverEntry;
    act(() => {
      callback?.([entry], observer);
    });

    expect(screen.getByTestId('probe').textContent).toBe('748');
  });
});
