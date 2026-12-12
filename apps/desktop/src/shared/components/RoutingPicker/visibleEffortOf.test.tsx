// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import type { EffortAxis } from '@goodboy/types';
import { EffortChips } from './EffortChips';
import { visibleEffortOf } from './visibleEffortOf';

afterEach(() => {
  cleanup();
});

const axis: EffortAxis = {
  label: 'Effort',
  levels: [
    { level: 'low', available: false },
    { level: 'medium', available: true },
    { level: 'high', available: true },
    { level: 'max', available: false },
  ],
};

const levelsOf = ({ activeLevel }: { readonly activeLevel: 'low' | 'max' | null }) =>
  visibleEffortOf({ axes: { effort: axis }, activeLevel })?.levels.map((entry) => entry.level);

describe('the effort levels the picker draws', () => {
  it('drops a level the model cannot run when it is not the active one', () => {
    expect(levelsOf({ activeLevel: null })).toEqual(['medium', 'high']);
  });

  it('keeps the active level even when the model cannot run it', () => {
    expect(levelsOf({ activeLevel: 'low' })).toEqual(['low', 'medium', 'high']);
    expect(levelsOf({ activeLevel: 'max' })).toEqual(['medium', 'high', 'max']);
  });

  it('draws nothing when no level is available and none is active', () => {
    const none: EffortAxis = {
      label: 'Effort',
      levels: [{ level: 'low', available: false }],
    };

    expect(visibleEffortOf({ axes: { effort: none } })).toBeNull();
  });
});

describe('the effort chips', () => {
  it('shows the stored level as the active chip, disabled with its reason', () => {
    const onPick = vi.fn();
    const shown = visibleEffortOf({ axes: { effort: axis }, activeLevel: 'low' });
    if (shown === null) {
      throw new Error('the effort axis is missing');
    }
    render(<EffortChips axis={shown} value="low" canEdit onPick={onPick} />);

    const low = screen.getByRole('button', { name: 'Low' });
    expect(low.getAttribute('aria-pressed')).toBe('true');
    expect((low as HTMLButtonElement).disabled).toBe(true);
    fireEvent.click(low);
    expect(onPick).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'High' }));
    expect(onPick).toHaveBeenCalledWith('high');
  });
});
