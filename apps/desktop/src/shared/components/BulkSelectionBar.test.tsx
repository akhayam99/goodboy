// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { BulkSelectionBar, type BulkConfirm } from './BulkSelectionBar';

afterEach(cleanup);

type RenderParams = {
  readonly count?: number;
  readonly confirm?: BulkConfirm | null;
  readonly onRun?: () => void;
  readonly onClear?: () => void;
  readonly onCancel?: () => void;
};

const renderBar = ({
  count = 2,
  confirm = null,
  onRun = vi.fn(),
  onClear = vi.fn(),
  onCancel = vi.fn(),
}: RenderParams) =>
  render(
    <BulkSelectionBar
      count={count}
      total={5}
      verbs={[
        { id: 'delete', label: 'Delete', ariaLabel: 'Delete selected runs', tone: 'danger', onRun },
      ]}
      confirm={confirm}
      onClear={onClear}
      onSelectAll={vi.fn()}
      onCancel={onCancel}
    />,
  );

describe('BulkSelectionBar', () => {
  it('shows the count and runs the verb', () => {
    const onRun = vi.fn();
    renderBar({ onRun });

    expect(screen.getByText('2 selected')).not.toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Delete selected runs' }));

    expect(onRun).toHaveBeenCalledTimes(1);
  });

  it('draws nothing when nothing is selected', () => {
    renderBar({ count: 0 });

    expect(screen.queryByRole('toolbar')).toBeNull();
  });

  it('asks inside the bar for an irreversible verb and runs only on confirm', () => {
    const onConfirm = vi.fn();
    renderBar({
      confirm: {
        title: 'Delete 2 artifacts from ledger-core?',
        description: 'Their copies on disk go away.',
        confirmLabel: 'Delete',
        onConfirm,
      },
    });

    expect(screen.getByText('Delete 2 artifacts from ledger-core?')).not.toBeNull();
    expect(onConfirm).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Delete' }));

    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('cancels the question without running it', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    renderBar({
      onCancel,
      confirm: { title: 'Delete 2 runs?', confirmLabel: 'Delete', onConfirm },
    });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(onCancel).toHaveBeenCalledTimes(1);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('clears the selection from the close control', () => {
    const onClear = vi.fn();
    renderBar({ onClear });

    fireEvent.click(screen.getByRole('button', { name: 'Clear selection' }));

    expect(onClear).toHaveBeenCalledTimes(1);
  });
});
