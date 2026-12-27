import type { HomeDay } from './homeDay';

type Params = {
  readonly day: HomeDay;
  readonly now: number;
};

type RowParams = {
  readonly kind: string;
  readonly session: string;
  readonly goal: string;
  readonly hoursAgo: number;
  readonly title: string;
  readonly number?: number;
};

const HOUR_MS = 3_600_000;

const ROWS: ReadonlyArray<RowParams> = [
  {
    kind: 'approved',
    session: 'reconciliation-export',
    goal: 'Reconcile the settlement export against the ledger snapshot',
    hoursAgo: 1.1,
    title: 'Reconcile the settlement export',
    number: 90,
  },
  {
    kind: 'opened',
    session: 'checkout-retry',
    goal: 'Mostrare lo stato dei tentativi nel registro',
    hoursAgo: 1.6,
    title: 'Mostrare lo stato dei tentativi nel registro delle notifiche',
    number: 61,
  },
  {
    kind: 'stopped',
    session: 'retire-cron',
    goal: 'Weekly dependency sweep',
    hoursAgo: 2.2,
    title: 'Implementer',
  },
  {
    kind: 'report',
    session: 'admin-pagination',
    goal: 'Stop retried webhooks posting a second credit',
    hoursAgo: 3.1,
    title: 'Why retried webhooks were slow',
  },
  {
    kind: 'merged',
    session: 'admin-pagination',
    goal: 'Stop retried webhooks posting a second credit',
    hoursAgo: 3.4,
    title: 'Credit every event once',
    number: 318,
  },
  {
    kind: 'merged',
    session: 'lockfile-bump',
    goal: 'Bump the lockfile after the security patch',
    hoursAgo: 4.2,
    title: 'Bump the lockfile after the security patch',
    number: 198,
  },
  {
    kind: 'merged',
    session: 'lockfile-bump',
    goal: 'Die Rechnungen vom November noch einmal abgleichen',
    hoursAgo: 5.4,
    title: 'Die Rechnungen vom November noch einmal abgleichen',
    number: 187,
  },
];

const COUNT: Readonly<Record<HomeDay, number>> = {
  full: 7,
  life: 7,
  crowd: 7,
  quiet: 2,
  one: 0,
  open: 2,
  first: 0,
  limit: 3,
  nocal: 5,
};

export const homeTraceRows = ({ day, now }: Params) =>
  ROWS.slice(0, COUNT[day]).map(({ kind, session, goal, hoursAgo, title, number }) => ({
    kind,
    ref_id: `scene-${kind}-${number ?? session}`,
    session_id: `mock-board-session-${session}`,
    goal,
    at_ms: now - hoursAgo * HOUR_MS,
    title,
    number: number ?? null,
    repository: number === undefined ? null : 'harborline/ledger-core',
    is_gitlab: 0,
  }));
