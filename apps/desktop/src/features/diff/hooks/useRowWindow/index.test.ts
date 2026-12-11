// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { useRowWindow } from '.';

type ScrollParams = {
  readonly element: HTMLDivElement;
  readonly top: number;
};

const scrollTo = ({ element, top }: ScrollParams) => {
  act(() => {
    element.scrollTop = top;
    element.dispatchEvent(new Event('scroll'));
  });
};

afterEach(cleanup);

describe('the row window of a scroll viewport', () => {
  it('follows the viewport that replaced the first one', () => {
    const { result } = renderHook(() => useRowWindow({ isWindowed: true }));
    const first = document.createElement('div');
    act(() => {
      result.current.viewportRef.current = first;
    });
    scrollTo({ element: first, top: 300 });
    expect(result.current.scrollTop).toBe(240);

    const second = document.createElement('div');
    act(() => {
      result.current.viewportRef.current = null;
      result.current.viewportRef.current = second;
    });
    scrollTo({ element: second, top: 1500 });
    expect(result.current.scrollTop).toBe(1440);

    scrollTo({ element: first, top: 40 });
    expect(result.current.scrollTop).toBe(1440);
  });

  it('re-renders once per step of scroll, not once per scroll event', () => {
    let renders = 0;
    const { result } = renderHook(() => {
      renders += 1;
      return useRowWindow({ isWindowed: true });
    });
    const element = document.createElement('div');
    act(() => {
      result.current.viewportRef.current = element;
    });
    const before = renders;

    for (const top of [1, 20, 60, 100, 119]) {
      scrollTo({ element, top });
    }

    expect(renders).toBe(before);
    scrollTo({ element, top: 125 });
    expect(renders).toBe(before + 1);
    expect(result.current.scrollTop).toBe(120);
  });
});
