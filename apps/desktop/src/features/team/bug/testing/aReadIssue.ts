import type { InboxRecord } from '../../../inbox/types';

type Params = {
  readonly key: string;
  readonly kind?: 'issue' | 'error';
};

export const aReadIssue = ({ key, kind = 'issue' }: Params): InboxRecord => ({
  key: `linear:${key}`,
  provider: 'linear',
  kind,
  identifier: key,
  title: 'A refund loses a cent',
  state: 'open',
  stateLabel: 'Open',
  updatedAt: '2026-12-15T09:00:00.000Z',
  url: `https://linear.app/harborline/issue/${key}`,
  context: 'Ledger',
  payload: {
    provider: 'linear',
    kind: 'issue',
    sessionId: null,
    issue: {
      id: key,
      identifier: key,
      title: 'A refund loses a cent',
      description: '',
      url: `https://linear.app/harborline/issue/${key}`,
      state: { name: 'Open', type: 'started' },
      team: { key: 'LED' },
      assignee: null,
      updatedAt: '2026-12-15T09:00:00.000Z',
    },
  },
});
