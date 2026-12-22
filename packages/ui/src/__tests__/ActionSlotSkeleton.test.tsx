// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, render, screen } from '@testing-library/react';
import { ActionSlotSkeleton } from '../components/ActionSlotSkeleton';
import { SKELETON_SHOW_AFTER_MS } from '../motionTimings';

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false,
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('ActionSlotSkeleton', () => {
  it('holds the size of the button from the first frame and draws nothing for the show delay', () => {
    render(<ActionSlotSkeleton gateKey="push" size="sm" words="two" />);
    const slot = screen.getByRole('status');
    expect(slot.className).toContain('h-7');
    expect(slot.className).toContain('w-24');
    expect(slot.children.length).toBe(0);
  });

  it('draws the bar once the show delay has passed, in the same box', () => {
    render(<ActionSlotSkeleton gateKey="push" size="sm" words="one" />);
    act(() => {
      vi.advanceTimersByTime(SKELETON_SHOW_AFTER_MS + 1);
    });
    const slot = screen.getByRole('status');
    expect(slot.children.length).toBe(1);
    expect(slot.className).toContain('h-7');
    expect(slot.className).toContain('w-16');
  });
});
