// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PrepareReportView } from '../../hooks/usePrepareReport';
import { AskBox } from '.';

const ROUTE = { provider: 'anthropic', model: 'sonnet', effort: 'medium' } as const;

type ViewParams = {
  readonly prepare: PrepareReportView['prepare'];
  readonly problem?: string;
};

const viewOf = ({ prepare, problem }: ViewParams): PrepareReportView => ({
  effective: ROUTE,
  suggestion: ROUTE,
  isPinned: false,
  connectedProviders: ['anthropic'],
  words: 120,
  hasReport: false,
  isBusy: false,
  canUndo: false,
  problem: problem ?? null,
  hasWriteFailed: problem !== undefined,
  pick: () => undefined,
  prepare,
  retry: async () => true,
  stop: async () => undefined,
  undo: async () => undefined,
});

afterEach(cleanup);

describe('AskBox', () => {
  it('clears the question once the report was written', async () => {
    const prepare = vi.fn(async () => true);
    render(<AskBox prepare={viewOf({ prepare })} />);
    const field = screen.getByRole('textbox', { name: 'What should the report cover?' });
    fireEvent.change(field, { target: { value: 'Focus on the Northwind decisions' } });

    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    expect(prepare).toHaveBeenCalledWith({ hint: 'Focus on the Northwind decisions' });
    await waitFor(() => expect(field).toHaveProperty('value', ''));
  });

  it('keeps the question when the report failed or nothing landed', async () => {
    const prepare = vi.fn(async () => false);
    render(<AskBox prepare={viewOf({ prepare })} />);
    const field = screen.getByRole('textbox', { name: 'What should the report cover?' });
    fireEvent.change(field, { target: { value: 'Focus on the Northwind decisions' } });

    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    await waitFor(() => expect(prepare).toHaveBeenCalledTimes(1));
    expect(field).toHaveProperty('value', 'Focus on the Northwind decisions');
  });

  it('shows the reason under the card and relabels the button to Retry report', () => {
    render(
      <AskBox
        prepare={viewOf({
          prepare: async () => false,
          problem: 'Report failed: Credit balance is too low',
        })}
      />,
    );

    screen.getByRole('alert');
    screen.getByText('Report failed: Credit balance is too low');
    expect(screen.queryByRole('button', { name: 'Write report' })).toBeNull();
    screen.getByRole('button', { name: 'Retry report' });
  });

  it('retries with the question that is still typed', async () => {
    const prepare = vi.fn(async () => true);
    render(
      <AskBox
        prepare={viewOf({ prepare, problem: 'Report failed: The provider took too long' })}
      />,
    );
    fireEvent.change(screen.getByRole('textbox', { name: 'What should the report cover?' }), {
      target: { value: 'Northwind risks' },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Retry report' }));

    await waitFor(() => expect(prepare).toHaveBeenCalledWith({ hint: 'Northwind risks' }));
  });

  it('tells the rail once the report landed', async () => {
    const onWritten = vi.fn();
    render(<AskBox prepare={viewOf({ prepare: async () => true })} onWritten={onWritten} />);

    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    await waitFor(() => expect(onWritten).toHaveBeenCalledTimes(1));
  });

  it('keeps Write report secondary while a call is live, so its own button stays the one filled', () => {
    render(<AskBox prepare={viewOf({ prepare: async () => true })} isQuiet />);

    expect(screen.getByRole('button', { name: 'Write report' }).getAttribute('data-variant')).toBe(
      'secondary',
    );
  });

  it('holds the filled button inside the one card, with no example chips', () => {
    render(<AskBox prepare={viewOf({ prepare: async () => true })} />);

    expect(screen.getByRole('button', { name: 'Write report' }).getAttribute('data-variant')).toBe(
      'primary',
    );
    expect(screen.queryByRole('button', { name: 'A short update for the client' })).toBeNull();
  });
});
