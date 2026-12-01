// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { OverviewEmpty } from './OverviewEmpty';

afterEach(cleanup);

describe('OverviewEmpty', () => {
  it('opens on what Impact is for, says what fills it and never names a spend', () => {
    render(<OverviewEmpty onStartSession={vi.fn()} />);

    expect(screen.getByRole('heading', { name: 'No finished sessions yet' })).toBeDefined();
    expect(
      screen.getByText(
        'What got done, and what it cost. Each finished session adds what it shipped and how long it took.',
      ),
    ).toBeDefined();
    expect(screen.queryByText(/spent today/)).toBeNull();
  });

  it('offers a new session', () => {
    const onStartSession = vi.fn();
    render(<OverviewEmpty onStartSession={onStartSession} />);

    fireEvent.click(screen.getByRole('button', { name: 'New session' }));

    expect(onStartSession).toHaveBeenCalledOnce();
  });
});
