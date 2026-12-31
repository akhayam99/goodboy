// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, renderHook } from '@testing-library/react';
import type { BrowserStep } from '@goodboy/types';
import type { BrowserLend, BrowserStepNow } from '../../../../store/slices/browser-lend/types';
import { aBrowserStep, STEP_LEND } from '../../testing/browserStepFixtures';
import { useHeldStep } from '.';

const NOW: BrowserStepNow = {
  stepId: 'one',
  what: 'type',
  label: 'Description',
  option: null,
  characters: null,
  lines: null,
  files: [],
  startedAt: 1,
};

type HookProps = {
  readonly lend: BrowserLend | null;
  readonly steps: ReadonlyArray<BrowserStep>;
};

const START: HookProps = { lend: { ...STEP_LEND, now: NOW }, steps: [] };

const held = () =>
  renderHook((props: HookProps) => useHeldStep(props), {
    initialProps: START,
  });

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the step under way between its end and its row', () => {
  it('stays until the finished step is there, so the list never gets shorter', () => {
    const { result, rerender } = held();

    rerender({ lend: STEP_LEND, steps: [] });
    expect(result.current?.now).toEqual(NOW);

    rerender({ lend: STEP_LEND, steps: [aBrowserStep({ what: 'type', stepId: 'one' })] });
    expect(result.current?.now).toBeNull();
  });

  it('goes by itself when the finished step never comes', () => {
    const { result, rerender } = held();
    rerender({ lend: STEP_LEND, steps: [] });

    act(() => {
      vi.advanceTimersByTime(2000);
    });

    expect(result.current?.now).toBeNull();
  });

  it('never stands on another tab or after the lend ended', () => {
    const { result, rerender } = held();

    rerender({ lend: { ...STEP_LEND, tabId: 'live-other' }, steps: [] });
    expect(result.current?.now).toBeNull();
    rerender({ lend: { ...STEP_LEND, generation: STEP_LEND.generation + 1 }, steps: [] });
    expect(result.current?.now).toBeNull();
    rerender({ lend: null, steps: [] });
    expect(result.current).toBeNull();
  });
});
