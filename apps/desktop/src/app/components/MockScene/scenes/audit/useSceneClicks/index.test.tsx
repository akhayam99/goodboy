// @vitest-environment happy-dom
import { renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useSceneClicks } from './index';

const LABELS = ['Newsletters', 'Cascadia Weekly'];

const addButton = ({ name }: { readonly name: string }): ReturnType<typeof vi.fn> => {
  const onClick = vi.fn();
  const button = document.createElement('button');
  button.textContent = name;
  button.addEventListener('click', onClick);
  document.body.append(button);
  return onClick;
};

const isHeld = (): boolean => document.documentElement.hasAttribute('data-scene-clicks');

const renderClicks = () =>
  renderHook(() =>
    useSceneClicks({
      isReady: true,
      labels: LABELS,
      selector: 'button',
      match: 'contains',
      intervalMs: 300,
    }),
  );

describe('useSceneClicks', () => {
  beforeEach(() => {
    vi.useFakeTimers();
  });

  afterEach(() => {
    vi.useRealTimers();
    document.body.replaceChildren();
  });

  it('marks the page until its last click, so a measure can wait for it', () => {
    const first = addButton({ name: 'Newsletters' });
    const { unmount } = renderClicks();

    vi.advanceTimersByTime(900);
    expect(first).toHaveBeenCalledTimes(1);
    expect(isHeld()).toBe(true);

    const last = addButton({ name: 'Cascadia Weekly' });
    vi.advanceTimersByTime(300);
    expect(last).toHaveBeenCalledTimes(1);
    expect(isHeld()).toBe(false);

    vi.advanceTimersByTime(900);
    expect(last).toHaveBeenCalledTimes(1);
    unmount();
  });

  it('takes the mark off when no button answers to its next label', () => {
    addButton({ name: 'Newsletters' });
    const { unmount } = renderClicks();

    vi.advanceTimersByTime(300 * 10);
    expect(isHeld()).toBe(true);
    vi.advanceTimersByTime(300);
    expect(isHeld()).toBe(false);
    unmount();
  });

  it('takes the mark with it when the scene leaves', () => {
    const { unmount } = renderClicks();
    expect(isHeld()).toBe(true);

    unmount();
    expect(isHeld()).toBe(false);
  });
});
