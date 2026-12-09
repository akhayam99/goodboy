// @vitest-environment happy-dom

import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ListGrid } from '../components/ListGrid/ListGrid';
import { ListGridRow } from '../components/ListGrid/ListGridRow';
import type { ListGridColumn } from '../components/ListGrid/listGridTemplate';

afterEach(cleanup);

const COLUMNS: ReadonlyArray<ListGridColumn> = [
  { key: 'title', width: 'fill', isTitle: true },
  { key: 'time', width: 56, align: 'end', isNumeric: true },
];

type RenderParams = {
  readonly isChecked: boolean;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly onOpen: () => void;
};

const renderRow = ({ isChecked, isOpen, onToggle, onOpen }: RenderParams) =>
  render(
    <ListGrid label="Runs" columns={COLUMNS} isSelectable>
      <ListGridRow
        ariaLabel="Run ledger-core"
        isSelected={isOpen}
        onSelect={onOpen}
        selection={{ id: 'run-1', label: 'Select Run ledger-core', isChecked, onToggle }}
        cells={['Run ledger-core', '1:12']}
      />
    </ListGrid>,
  );

describe('ListGridRow selection', () => {
  it('keeps checked and open as two states of the row', () => {
    renderRow({ isChecked: true, isOpen: false, onToggle: vi.fn(), onOpen: vi.fn() });
    const row = screen.getByRole('button', { name: 'Run ledger-core' });

    expect(row.getAttribute('data-checked')).toBe('true');
    expect(row.getAttribute('data-selected')).toBe('false');
    expect(row.getAttribute('aria-current')).toBeNull();
  });

  it('marks the row for the sweep with its select id', () => {
    renderRow({ isChecked: false, isOpen: true, onToggle: vi.fn(), onOpen: vi.fn() });

    expect(document.querySelector('[data-select-id="run-1"]')).not.toBeNull();
    expect(
      screen.getByRole('button', { name: 'Run ledger-core' }).getAttribute('aria-current'),
    ).toBe('true');
  });

  it('toggles from the box without opening the row', () => {
    const onToggle = vi.fn();
    const onOpen = vi.fn();
    renderRow({ isChecked: false, isOpen: false, onToggle, onOpen });

    fireEvent.click(screen.getByRole('checkbox', { name: 'Select Run ledger-core' }));

    expect(onToggle).toHaveBeenCalledTimes(1);
    expect(onOpen).not.toHaveBeenCalled();
  });

  it('opens from the row and hands the click event over', () => {
    const onOpen = vi.fn();
    renderRow({ isChecked: false, isOpen: false, onToggle: vi.fn(), onOpen });

    fireEvent.click(screen.getByRole('button', { name: 'Run ledger-core' }), { shiftKey: true });

    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(onOpen.mock.calls[0]?.[0]).toMatchObject({ shiftKey: true });
  });

  it('draws no box and no select id on a row without a selection', () => {
    render(
      <ListGrid label="Runs" columns={COLUMNS}>
        <ListGridRow ariaLabel="Run ledger-core" onSelect={vi.fn()} cells={['Run', '1:12']} />
      </ListGrid>,
    );

    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(document.querySelector('[data-select-id]')).toBeNull();
  });
});
