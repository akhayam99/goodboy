import type { InboxRecord } from '../types';

type Params = Partial<InboxRecord> & Pick<InboxRecord, 'key'>;

type AssignedParams = Pick<InboxRecord, 'key'> &
  Partial<Pick<InboxRecord, 'title' | 'state' | 'stateLabel' | 'updatedAt'>> & {
    readonly priority?: number;
  };

export const anInboxRecord = (overrides: Params): InboxRecord => ({
  provider: 'sentry',
  kind: 'error',
  identifier: 'PAYMENTS-API-7K1',
  title: 'TypeError in ledger export',
  state: 'alert',
  stateLabel: 'Unresolved',
  updatedAt: '2026-12-28T10:00:00Z',
  url: '',
  context: 'payments-api',
  payload: {
    provider: 'sentry',
    kind: 'error',
    issue: {
      id: '1',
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
  ...overrides,
});

export const anAssignedRecord = ({
  title = 'Ledger export times out',
  state = 'open',
  stateLabel = 'Todo',
  updatedAt = '2026-12-28T10:00:00Z',
  priority = 0,
  key,
}: AssignedParams): InboxRecord =>
  anInboxRecord({
    key,
    provider: 'linear',
    kind: 'issue',
    identifier: 'HBL-412',
    title,
    state,
    stateLabel,
    updatedAt,
    payload: {
      provider: 'linear',
      kind: 'issue',
      issue: {
        id: key,
        identifier: 'HBL-412',
        title,
        description: null,
        url: '',
        state: { name: stateLabel, type: state === 'active' ? 'started' : 'unstarted' },
        team: { key: 'HBL' },
        priority,
        assignee: { name: 'Acme Ops' },
        updatedAt,
      },
      sessionId: null,
    },
  });
