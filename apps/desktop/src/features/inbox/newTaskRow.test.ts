// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { newTaskRowOf } from './newTaskRow';
import type { InboxRecord } from './types';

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

describe('newTaskRowOf', () => {
  it('keeps what a card shows and marks an error and an openable link', () => {
    expect(newTaskRowOf({ record: sentry('7K1', 'https://sentry.example/7K1') })).toEqual({
      key: 'sentry:error:7K1',
      provider: 'sentry',
      identifier: 'PAYMENTS-API-7K1',
      title: 'TypeError in ledger export',
      context: 'ledger/export.ts',
      isError: true,
      isOpenable: true,
    });
  });

  it('marks an issue as not an error and a record with no link as not openable', () => {
    const row = newTaskRowOf({ record: { ...linear('1'), url: '' } });

    expect(row.isError).toBe(false);
    expect(row.isOpenable).toBe(false);
  });
});
