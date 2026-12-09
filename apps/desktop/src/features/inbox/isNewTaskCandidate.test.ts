// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { isNewTaskCandidate } from './isNewTaskCandidate';
import type { InboxRecord } from './types';

const sentry: InboxRecord = {
  key: 'sentry:error:7K1',
  provider: 'sentry',
  kind: 'error',
  identifier: 'PAYMENTS-API-7K1',
  title: 'TypeError in ledger export',
  state: 'alert',
  stateLabel: 'Unresolved',
  updatedAt: '2026-12-09T08:30:00Z',
  url: '',
  context: '',
  payload: {
    provider: 'sentry',
    kind: 'error',
    issue: {
      id: '7K1',
      shortId: 'PAYMENTS-API-7K1',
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
};

const unassigned: InboxRecord = {
  key: 'linear:issue:2',
  provider: 'linear',
  kind: 'issue',
  identifier: 'HBL-413',
  title: 'Ledger export footer',
  state: 'open',
  stateLabel: 'Todo',
  updatedAt: '2026-12-09T08:00:00Z',
  url: '',
  context: '',
  payload: {
    provider: 'linear',
    kind: 'issue',
    issue: {
      id: '2',
      identifier: 'HBL-413',
      title: 'Ledger export footer',
      description: null,
      url: '',
      state: { name: 'Todo', type: 'unstarted' },
      team: { key: 'HBL' },
      assignee: null,
      updatedAt: '',
    },
    sessionId: null,
  },
};

describe('isNewTaskCandidate', () => {
  it('counts a Sentry error as a new task even though nobody is assigned', () => {
    expect(isNewTaskCandidate({ record: sentry, isStarred: false })).toBe(true);
  });

  it('keeps the for me rule for the rest', () => {
    expect(isNewTaskCandidate({ record: unassigned, isStarred: false })).toBe(false);
    expect(isNewTaskCandidate({ record: unassigned, isStarred: true })).toBe(true);
  });
});
