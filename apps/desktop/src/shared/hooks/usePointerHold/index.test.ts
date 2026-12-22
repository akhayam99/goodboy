// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import { usePointerHold } from '.';

describe('usePointerHold', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('holds while the pointer is over and lets go on leave', () => {
    const view = renderHook(() => usePointerHold());

    act(() => view.result.current.handlers.onPointerEnter());
    expect(view.result.current.isHeld).toBe(true);
    act(() => view.result.current.handlers.onPointerLeave());

    expect(view.result.current.isHeld).toBe(false);
  });

  it('holds for 400 ms after a press even when the pointer already left', () => {
    const view = renderHook(() => usePointerHold());

    act(() => view.result.current.handlers.onPointerDown());
    act(() => {
      vi.advanceTimersByTime(399);
    });
    expect(view.result.current.isHeld).toBe(true);
    act(() => {
      vi.advanceTimersByTime(1);
    });

    expect(view.result.current.isHeld).toBe(false);
  });
});
