import type { InboxRecord } from '../../../../../../features/inbox/types';
import type { LinearIssue } from '../../../../../../features/integrations/linear/client';

const DAY_MS = 86_400_000;

type TaskParams = {
  readonly code: string;
  readonly title: string;
  readonly days: number;
  readonly step?: 'started' | 'review' | 'unstarted';
  readonly isMine?: boolean;
  readonly priority?: number;
};

const STATUS_OF = {
  started: { name: 'In progress', type: 'started' },
  review: { name: 'In review', type: 'started' },
  unstarted: { name: 'Todo', type: 'unstarted' },
} as const;

const PRIORITY_LABELS = ['', 'Urgent', 'High', 'Medium', 'Low'];

const taskOf = ({
  code,
  title,
  days,
  step = 'unstarted',
  isMine = false,
  priority = 0,
}: TaskParams): InboxRecord => {
  const state = STATUS_OF[step];
  const issue: LinearIssue = {
    id: `mock-tidy-${code}`,
    identifier: code,
    title,
    description: null,
    url: `https://example.invalid/linear/${code}`,
    state,
    team: { key: 'HBL' },
    priority,
    priorityLabel: PRIORITY_LABELS[priority] ?? '',
    project: { name: 'Ledger' },
    assignee: isMine ? { name: 'Acme Ops' } : null,
    updatedAt: new Date(Date.now() - days * DAY_MS).toISOString(),
  };
  return {
    key: `linear:issue:${issue.id}`,
    provider: 'linear',
    kind: 'issue',
    identifier: code,
    title,
    state: step === 'unstarted' ? 'open' : 'active',
    stateLabel: state.name,
    updatedAt: issue.updatedAt,
    url: issue.url,
    context: 'Ledger',
    payload: { provider: 'linear', kind: 'issue', issue, sessionId: null },
  };
};

const RECENT: ReadonlyArray<InboxRecord> = [
  taskOf({
    code: 'HBL-412',
    title: 'Ledger export times out over 10k rows',
    days: 0.1,
    step: 'started',
    isMine: true,
    priority: 2,
  }),
  taskOf({
    code: 'HBL-398',
    title: 'Webhook retries stop after the first failure',
    days: 1,
    step: 'review',
    isMine: true,
    priority: 3,
  }),
  taskOf({
    code: 'HBL-377',
    title: 'Settlement report rounds negative fees up',
    days: 2,
    isMine: true,
    priority: 4,
  }),
  taskOf({
    code: 'HBL-405',
    title: 'Payout batch skips accounts opened today',
    days: 3,
    step: 'started',
    priority: 1,
  }),
  taskOf({ code: 'HBL-409', title: 'Currency switch keeps the old symbol on receipts', days: 1 }),
];

const OLD: ReadonlyArray<InboxRecord> = Array.from({ length: 37 }, (_, index) =>
  taskOf({
    code: `HBL-${100 + index}`,
    title: `Invoice PDF cuts the last line on long orders (${index + 1})`,
    days: 61 + index * 5,
    isMine: index % 3 === 0,
  }),
);

const LONG_TITLE =
  'Refunds on split payments leave the second charge captured when the first card is replaced between the authorization and the settlement of the order, and the customer sees both on the same statement';

export const TIDY_TASKS = {
  mixed: [...RECENT, ...OLD],
  recent: RECENT,
  bare: RECENT.map((record) =>
    record.payload.provider === 'linear' && record.payload.kind === 'issue'
      ? {
          ...record,
          payload: { ...record.payload, issue: { ...record.payload.issue, priority: 0 } },
        }
      : record,
  ),
  old: OLD.filter((record) => record.stateLabel === 'Todo'),
  long: [
    taskOf({
      code: 'HARBORLINE-PAYMENTS-20412',
      title: LONG_TITLE,
      days: 0.2,
      step: 'started',
      isMine: true,
      priority: 1,
    }),
    taskOf({
      code: 'HARBORLINE-PAYMENTS-20398',
      title: `${LONG_TITLE}. ${LONG_TITLE}`,
      days: 40,
      priority: 2,
    }),
    ...RECENT,
    ...OLD,
  ],
  none: [],
} satisfies Readonly<Record<string, ReadonlyArray<InboxRecord>>>;
