// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { InboxRecord } from '../../inbox/types';
import { taskRowsOf } from './taskRowsOf';

const linear = (id: string): InboxRecord => ({
  key: `linear:issue:${id}`,
  provider: 'linear',
  kind: 'issue',
  identifier: `HBL-${id}`,
  title: `Ledger task ${id}`,
  state: 'open',
  stateLabel: 'Todo',
  updatedAt: '2026-12-09T08:00:00Z',
  url: `https://linear.example/HBL-${id}`,
  context: 'Harborline',
  payload: {
    provider: 'linear',
    kind: 'issue',
    issue: {
      id,
      identifier: `HBL-${id}`,
      title: `Ledger task ${id}`,
      description: null,
      url: '',
      state: { name: 'Todo', type: 'unstarted' },
      team: { key: 'HBL' },
      assignee: { name: 'Acme Ops' },
      updatedAt: '',
    },
    sessionId: null,
  },
});

const sentry = (id: string, url: string): InboxRecord => ({
  key: `sentry:error:${id}`,
  provider: 'sentry',
  kind: 'error',
  identifier: `PAYMENTS-API-${id}`,
  title: 'TypeError in ledger export',
  state: 'alert',
  stateLabel: 'Unresolved',
  updatedAt: '2026-12-09T08:30:00Z',
  url,
  context: 'ledger/export.ts',
  payload: {
    provider: 'sentry',
    kind: 'error',
    issue: {
      id,
      shortId: `PAYMENTS-API-${id}`,
      title: 'TypeError in ledger export',
      culprit: null,
      level: null,
      status: 'unresolved',
      count: null,
      userCount: null,
      firstSeen: null,
      lastSeen: null,
      permalink: null,
      metadata: null,
    },
    sessionId: null,
  },
});

describe('taskRowsOf', () => {
  it('keeps only the new records, counts the Sentry errors and caps the rows', () => {
    const rows = taskRowsOf({
      records: [linear('1'), linear('2'), sentry('7K1', 'https://sentry.example/7K1'), linear('3')],
      newKeys: ['linear:issue:1', 'sentry:error:7K1', 'linear:issue:3'],
      limit: 2,
    });

    expect(rows.total).toBe(3);
    expect(rows.errorCount).toBe(1);
    expect(rows.rows.map((row) => row.identifier)).toEqual(['HBL-1', 'PAYMENTS-API-7K1']);
    expect(rows.errorRows.map((row) => row.identifier)).toEqual(['PAYMENTS-API-7K1']);
    expect(rows.errorRows[0]?.isError).toBe(true);
  });

  it('marks a record with no link as not openable and returns nothing with no new keys', () => {
    const none = taskRowsOf({ records: [linear('1')], newKeys: [], limit: 3 });
    const bare = taskRowsOf({
      records: [sentry('9X2', '')],
      newKeys: ['sentry:error:9X2'],
      limit: 3,
    });

    expect(none).toEqual({ total: 0, errorCount: 0, rows: [], errorRows: [] });
    expect(bare.rows[0]?.isOpenable).toBe(false);
  });
});
