// @vitest-environment happy-dom

import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { newCountWord } from '../../../newCountWord';
import { TasksCountChip } from '.';

afterEach(cleanup);

const record = ({ key, state }: { readonly key: string; readonly state: 'open' | 'done' }) => ({
  key,
  state,
});

describe('TasksCountChip', () => {
  it('shows nothing when no task is new', () => {
    const records = [record({ key: 'a', state: 'open' }), record({ key: 'b', state: 'done' })];
    render(<TasksCountChip records={records} />);

    expect(screen.queryByTestId('tasks-count')).toBeNull();
  });

  it('shows only the new count, with thousands separators', () => {
    const records = Array.from({ length: 1024 }, (_, index) =>
      record({ key: `k${index}`, state: 'open' }),
    );
    const newKeys = new Set(Array.from({ length: 1000 }, (_, index) => `k${index}`));
    render(<TasksCountChip records={records} newKeys={newKeys} />);

    expect(screen.getByTestId('tasks-count').textContent).toBe(newCountWord({ records, newKeys }));
    expect(screen.getByTestId('tasks-count').textContent).toBe('1,000 new');
  });
});
