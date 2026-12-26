import type { SessionExternalTask, SessionId } from '@goodboy/types';
import type { LinearIssue } from '../../../../features/integrations/linear/client';
import { SESSION } from './activityRunSeed';

type TaskSeed = {
  readonly identifier: string;
  readonly title: string;
  readonly state: LinearIssue['state'];
  readonly branch?: string;
};

type Params = {
  readonly sessionId: SessionId;
};

const SEEDS: ReadonlyArray<TaskSeed> = [
  {
    identifier: 'HBL-412',
    title: 'Retried webhooks post a second credit',
    state: { name: 'In progress', type: 'started' },
  },
  {
    identifier: 'HBL-398',
    title: 'Show the retry count on each delivery',
    state: { name: 'Todo', type: 'unstarted' },
  },
  {
    identifier: 'HBL-388',
    title: 'Log the delivery id of every webhook',
    state: { name: 'Done', type: 'completed' },
    branch: 'hl/log-delivery-id',
  },
  {
    identifier: 'HBL-371',
    title: 'Alert when a credit is reversed by hand',
    state: { name: 'Done', type: 'completed' },
    branch: 'hl/reversal-alert',
  },
];

const OPEN_WORK: ReadonlyArray<TaskSeed> = [
  {
    identifier: 'HBL-421',
    title: 'Reject a webhook signed with a rotated secret',
    state: { name: 'Todo', type: 'unstarted' },
  },
  {
    identifier: 'HBL-419',
    title: 'Page the owner of a stuck delivery',
    state: { name: 'Backlog', type: 'backlog' },
  },
];

const idOf = ({ identifier }: Pick<TaskSeed, 'identifier'>): string => `mock-linear-${identifier}`;

const urlOf = ({ identifier }: Pick<TaskSeed, 'identifier'>): string =>
  `https://example.invalid/linear/${identifier}`;

export const linkedTasksOf = ({
  sessionId,
}: Params): {
  readonly tasks: ReadonlyArray<SessionExternalTask>;
  readonly issues: ReadonlyArray<LinearIssue>;
} => ({
  tasks: [
    ...SEEDS.map((seed): SessionExternalTask => ({
      sessionId,
      provider: 'linear',
      externalId: idOf(seed),
      identifier: seed.identifier,
      title: seed.title,
      url: urlOf(seed),
      createdAt: SESSION.createdAt,
      relation: 'part-of',
      ...(seed.branch === undefined
        ? { scope: 'session' }
        : { scope: 'branch', branch: seed.branch }),
    })),
    {
      sessionId,
      provider: 'sentry',
      externalId: 'mock-sentry-payments-7k',
      identifier: 'PAYMENTS-7K',
      title: 'DuplicateCreditError in applyWebhook',
      url: 'https://example.invalid/sentry/PAYMENTS-7K',
      createdAt: SESSION.createdAt,
      scope: 'session',
    },
  ],
  issues: [...SEEDS, ...OPEN_WORK].map((seed) => ({
    id: idOf(seed),
    identifier: seed.identifier,
    title: seed.title,
    description: null,
    url: urlOf(seed),
    state: seed.state,
    team: { key: 'HBL' },
    project: { name: 'Payments' },
    updatedAt: SESSION.updatedAt,
  })),
});
