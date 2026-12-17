// @vitest-environment node

import { beforeEach, describe, expect, it, vi } from 'vitest';

const runDestination = vi.hoisted(() => vi.fn());

vi.mock('../runDestination', () => ({ runDestination }));

import { goToEntries } from './goToEntries';

describe('goToEntries', () => {
  beforeEach(() => {
    runDestination.mockClear();
  });

  it('lists Voice control as a Go to row with no chord, and runs the voice page', () => {
    const row = goToEntries({ hasWorkspace: true }).find(
      (entry) => entry.label === 'Voice control',
    );

    expect(row?.kind).toBe('goto');
    expect(row?.shortcut).toBeUndefined();

    row?.run();

    expect(runDestination).toHaveBeenCalledExactlyOnceWith({ id: 'voice' });
  });
});
