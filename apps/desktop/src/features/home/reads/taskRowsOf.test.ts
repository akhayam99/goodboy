// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { NewTaskRow } from '../../inbox/newTaskRow';
import { taskRowsOf } from './taskRowsOf';

const row = ({ id, isError }: { readonly id: string; readonly isError: boolean }): NewTaskRow => ({
  key: `${isError ? 'sentry' : 'linear'}:${id}`,
  provider: isError ? 'sentry' : 'linear',
  identifier: isError ? `PAYMENTS-API-${id}` : `HBL-${id}`,
  title: 'Ledger task',
  context: 'Harborline',
  isError,
  isOpenable: true,
});

describe('taskRowsOf', () => {
  it('counts the Sentry errors and caps the rows', () => {
    const rows = taskRowsOf({
      rows: [
        row({ id: '1', isError: false }),
        row({ id: '7K1', isError: true }),
        row({ id: '3', isError: false }),
      ],
      limit: 2,
    });

    expect(rows.total).toBe(3);
    expect(rows.errorCount).toBe(1);
    expect(rows.rows.map((entry) => entry.identifier)).toEqual(['HBL-1', 'PAYMENTS-API-7K1']);
    expect(rows.errorRows.map((entry) => entry.identifier)).toEqual(['PAYMENTS-API-7K1']);
  });

  it('returns nothing for no new rows', () => {
    expect(taskRowsOf({ rows: [], limit: 3 })).toEqual({
      total: 0,
      errorCount: 0,
      rows: [],
      errorRows: [],
    });
  });
});
