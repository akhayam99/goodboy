import type { SessionId } from '@goodboy/types';
import { adaptLinearIssues } from '../../features/inbox/adapters/linear';
import type { InboxRecord } from '../../features/inbox/types';

type Params = {
  readonly id: string;
  readonly identifier: string;
  readonly title: string;
  readonly updatedAt: string;
  readonly stateType?: string;
  readonly stateName?: string;
  readonly isAssigned?: boolean;
  readonly sessionId?: SessionId | null;
};

export const linearTaskOf = ({
  id,
  identifier,
  title,
  updatedAt,
  stateType = 'started',
  stateName = 'In Progress',
  isAssigned = true,
  sessionId = null,
}: Params): InboxRecord => {
  const [record] = adaptLinearIssues({
    groups: [
      {
        key: 'started',
        label: 'In progress',
        rows: [
          {
            issue: {
              id,
              identifier,
              title,
              description: null,
              url: `https://example.com/northwind/issue/${identifier}`,
              state: { name: stateName, type: stateType },
              team: { key: 'NW' },
              assignee: isAssigned ? { name: 'Robin Hale' } : null,
              updatedAt,
            },
            sessionId,
          },
        ],
      },
    ],
  });
  if (record === undefined) {
    throw new Error('linearTaskOf built no record');
  }
  return record;
};
