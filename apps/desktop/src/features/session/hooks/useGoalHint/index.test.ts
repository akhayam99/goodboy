// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import { brandId, type SessionId } from '@goodboy/types';
import { useGoalHint } from '.';

const SESSION = brandId<SessionId>({ value: 'session-goal-hint' });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe('useGoalHint', () => {
  it('keeps a dismissed hint away in the next view too', () => {
    const first = renderHook(() => useGoalHint({ sessionId: SESSION }));
    act(() => first.result.current.dismiss());
    expect(first.result.current.isDismissed).toBe(true);

    const second = renderHook(() => useGoalHint({ sessionId: SESSION }));
    expect(second.result.current.isDismissed).toBe(true);
  });

  it('keeps the hint away in this view when it cannot be saved', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota');
    });
    const view = renderHook(() => useGoalHint({ sessionId: SESSION }));
    act(() => view.result.current.dismiss());
    expect(view.result.current.isDismissed).toBe(true);
  });
});
