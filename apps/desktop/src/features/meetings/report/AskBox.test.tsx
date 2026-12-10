// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import type { PrepareReportView } from '../hooks/usePrepareReport';
import { AskBox } from './AskBox';

const ROUTE = { provider: 'anthropic', model: 'sonnet', effort: 'medium' } as const;

type ViewParams = {
  readonly prepare: PrepareReportView['prepare'];
};

const viewOf = ({ prepare }: ViewParams): PrepareReportView => ({
  effective: ROUTE,
  suggestion: ROUTE,
  isPinned: false,
  connectedProviders: ['anthropic'],
  words: 120,
  hasReport: false,
  isBusy: false,
  canUndo: false,
  problem: null,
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
    await waitFor(() => expect((field as HTMLTextAreaElement).value).toBe(''));
  });

  it('keeps the question when the report failed or nothing landed', async () => {
    const prepare = vi.fn(async () => false);
    render(<AskBox prepare={viewOf({ prepare })} />);
    const field = screen.getByRole('textbox', { name: 'What should the report cover?' });
    fireEvent.change(field, { target: { value: 'Focus on the Northwind decisions' } });

    fireEvent.click(screen.getByRole('button', { name: 'Write report' }));

    await waitFor(() => expect(prepare).toHaveBeenCalledTimes(1));
    expect((field as HTMLTextAreaElement).value).toBe('Focus on the Northwind decisions');
  });
});
