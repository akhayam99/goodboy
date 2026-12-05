// @vitest-environment happy-dom

import { describe, expect, it, vi } from 'vitest';
import { act, renderHook } from '@testing-library/react';
import type { WorkflowAutonomy } from '@goodboy/types';
import { makeGate } from '../../../../store/runtime/auto/testing/makeGate';
import { useAutonomyPick } from './index';

type SaveParams = {
  readonly next: WorkflowAutonomy;
};

type SaveFn = (params: SaveParams) => Promise<void>;

type FailureFn = (params: { readonly failure: unknown }) => void;

describe('picking when a run asks', () => {
  it('saves the new choice and goes idle again', async () => {
    const save = vi.fn<SaveFn>(async () => undefined);
    const { result } = renderHook(() =>
      useAutonomyPick({ current: 1, save, onFailure: vi.fn<FailureFn>() }),
    );

    await act(async () => {
      await result.current.pick({ next: 4 });
    });

    expect(save).toHaveBeenCalledWith({ next: 4 });
    expect(result.current.isBusy).toBe(false);
  });

  it('does nothing when the choice is already the current one', async () => {
    const save = vi.fn<SaveFn>(async () => undefined);
    const { result } = renderHook(() =>
      useAutonomyPick({ current: 1, save, onFailure: vi.fn<FailureFn>() }),
    );

    await act(async () => {
      await result.current.pick({ next: 1 });
    });

    expect(save).not.toHaveBeenCalled();
  });

  it('is busy while the save is pending and ignores a second pick', async () => {
    const gate = makeGate();
    const save = vi.fn<SaveFn>(async () => {
      await gate.promise;
    });
    const { result } = renderHook(() =>
      useAutonomyPick({ current: 1, save, onFailure: vi.fn<FailureFn>() }),
    );

    let first: Promise<void> = Promise.resolve();
    act(() => {
      first = result.current.pick({ next: 4 });
    });
    expect(result.current.isBusy).toBe(true);

    await act(async () => {
      await result.current.pick({ next: 3 });
    });
    expect(save).toHaveBeenCalledTimes(1);

    gate.open();
    await act(async () => {
      await first;
    });
    expect(result.current.isBusy).toBe(false);
  });

  it('hands the failure on, frees the chip and lets the next try save', async () => {
    const failure = new Error('the database is locked');
    const save = vi.fn<SaveFn>().mockRejectedValueOnce(failure).mockResolvedValueOnce(undefined);
    const onFailure = vi.fn<FailureFn>();
    const { result } = renderHook(() => useAutonomyPick({ current: 1, save, onFailure }));

    await act(async () => {
      await result.current.pick({ next: 4 });
    });
    expect(onFailure).toHaveBeenCalledWith({ failure });
    expect(result.current.isBusy).toBe(false);

    await act(async () => {
      await result.current.pick({ next: 4 });
    });
    expect(save).toHaveBeenCalledTimes(2);
    expect(onFailure).toHaveBeenCalledTimes(1);
  });
});
