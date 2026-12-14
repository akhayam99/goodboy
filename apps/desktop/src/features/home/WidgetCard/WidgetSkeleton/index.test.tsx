// @vitest-environment happy-dom

import { act, cleanup, render, screen } from '@testing-library/react';
import { SKELETON_SHOW_AFTER_MS } from '@goodboy/ui';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WidgetSkeleton } from '.';

beforeEach(() => {
  vi.useFakeTimers();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('the home widget skeleton', () => {
  it('stays empty through a fast load and shows its bars only after the gate', () => {
    render(<WidgetSkeleton label="Loading spend" />);
    const status = screen.getByRole('status', { name: 'Loading spend' });

    expect(status.children).toHaveLength(0);

    act(() => {
      vi.advanceTimersByTime(SKELETON_SHOW_AFTER_MS);
    });

    expect(status.children).toHaveLength(2);
  });
});
