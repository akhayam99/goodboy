import type {
  BugAccount,
  BugFinding,
  BugLook,
  BugPlace,
} from '../../../../../../features/team/bug/bugLookTypes';
import { bugTextOf } from '../../../../../../features/team/bug/bugTextOf';
import { LOOK_VERB } from '../../../../../../features/team/bug/LOOK_VERB';
import { HERE_KEY } from '../../../../../../features/team/work/HERE_KEY';
import { newThreadTurn } from '../../../../../../features/team/work/newThreadTurn';
import type { TeamChatTurn } from '../../../../../../features/team/work/teamChatTypes';
import type { LookSource } from '../../../../../../features/team/work/threadLookTypes';
import type { TeamSceneVariant } from './teamSceneTypes';

type LookedParams = Partial<Omit<TeamChatTurn, 'look'>> & {
  readonly look: Partial<BugLook>;
};

type PlaceParams = Pick<BugPlace, 'path' | 'line' | 'change'>;

type SourceParams = Pick<LookSource, 'label'> & Partial<LookSource>;

const CLAUDE = { providerId: 'anthropic', label: 'Claude' } as const;
const CHANGED_AT = Date.parse('2026-12-02T10:00:00Z') / 1000;

const sourceOf = ({ label, ...rest }: SourceParams): LookSource => ({
  key: label,
  label,
  read: 'whole',
  place: null,
  replaces: [],
  ...rest,
});

const THREAD = sourceOf({ key: HERE_KEY, label: 'This thread' });
const TASK = sourceOf({ label: 'LED-12' });
const SENTRY = sourceOf({ label: 'Sentry', read: 'none' });
const CODE = sourceOf({ label: 'payments-api' });

const ACCOUNT: BugAccount = {
  happens: 'An invoice with two partial refunds comes back one cent short.',
  expected: 'The parts add up to the amount that was paid.',
  when: 'Since the release of last week, on every odd total.',
  repeat: 'Refund one invoice of 10.01 in two parts, then read the export.',
  names: ['splitRefund', 'Math.round', 'src/refund/splitRefund.ts'],
};

const bugPlaceOf = ({ path, line, change }: PlaceParams): BugPlace => ({
  project: 'payments-api',
  root: '/mock/payments-api',
  path,
  line,
  change,
});

const FINDING: BugFinding = {
  cause:
    'splitRefund() rounds each part on its own and adds them after, so two parts of an odd total lose one cent.',
  sure: 'sure',
  places: [
    bugPlaceOf({
      path: 'src/refund/splitRefund.ts',
      line: 18,
      change: {
        kind: 'committed',
        sha: '4f9d21c07ab1',
        author: 'Omar Teller',
        changedAt: CHANGED_AT,
        subject: 'Split a refund in parts (#212)',
      },
    }),
    bugPlaceOf({ path: 'src/refund/export.ts', line: 41, change: { kind: 'local' } }),
  ],
  proof: 'Add a test that refunds 10.01 in two parts and expects 10.01 back. It fails today.',
  unknown: 'Which invoices of the past are off by a cent.',
  lookedAt: null,
  branches: [],
};

const READ_TASK = {
  key: 'LED-12',
  recordKey: 'linear:LED-12',
  url: 'https://linear.app/harborline/issue/LED-12',
};

const LONG_FINDING: BugFinding = {
  ...FINDING,
  branches: [{ project: 'ledger-core', branch: 'ada/settlement-and-reconciliation-export' }],
  cause: `${FINDING.cause} The same rounding runs again when the nightly export of the settlement joins the parts of Harborline, Northwind, Acme and Cascadia, so a total that was right in the morning can be wrong at night. Nothing compares the two sums, so no error is written.`,
  sure: 'likely',
  places: Array.from({ length: 6 }, (_, index) =>
    bugPlaceOf({
      path: `packages/settlement-and-reconciliation/src/exports/quarterly/splitRefundIntoPartsForEachCustomer${index}.ts`,
      line: 1218 + index,
      change: {
        kind: 'committed',
        sha: `4f9d21c07ab${index}`,
        author: 'Maximiliana Featherstonehaugh-Cholmondeley',
        changedAt: CHANGED_AT,
        subject:
          'Round each part of a refund before the nightly export of the settlement joins them (#212)',
      },
    }),
  ),
};

const lookedOf = ({ look, ...rest }: LookedParams): TeamChatTurn => ({
  ...newThreadTurn({ id: 'looked', question: LOOK_VERB }),
  status: 'done',
  sources: [THREAD, TASK, CODE],
  readers: [CLAUDE],
  spend: { usd: 0.084, tokens: 41_200 },
  answer: look.finding == null ? null : bugTextOf({ finding: look.finding }),
  look: {
    stage: 'done',
    startedAt: Date.now() - 74_000,
    tookMs: 134_000,
    runId: null,
    hold: 'held',
    account: ACCOUNT,
    finding: null,
    readTask: null,
    task: null,
    sessionId: null,
    ...look,
  },
  ...rest,
});

const LOOKED = lookedOf({ look: { finding: FINDING } });

const TELLING = lookedOf({
  status: 'running',
  reading: 'Reading Sentry',
  sources: [THREAD, TASK],
  look: { stage: 'telling', account: null, startedAt: Date.now() - 9000 },
});

const LOOKING = lookedOf({
  status: 'running',
  reading: 'Reading splitRefund.ts',
  sources: [THREAD, TASK, SENTRY],
  look: { stage: 'checking' },
});

const OFFERED = lookedOf({
  sources: [THREAD, TASK],
  look: { stage: 'offered', hold: 'none-held' },
});

const FAILED = lookedOf({
  status: 'failed',
  error: 'The agent found no cause in ten minutes. Try again.',
  sources: [THREAD, TASK],
  look: { stage: 'checking' },
});

const NO_CAUSE = lookedOf({
  look: {
    finding: {
      cause: null,
      sure: null,
      places: [],
      branches: [],
      proof: null,
      unknown: 'Which build the person of Northwind had open.',
      lookedAt:
        'The refund, its rounding and the export of payments-api. The parts add up in all three.',
    },
  },
});

export const TEAM_LOOK_CHATS: Readonly<
  Partial<Record<TeamSceneVariant, ReadonlyArray<TeamChatTurn>>>
> = {
  'bug-telling': [TELLING],
  'bug-looking': [LOOKING],
  'bug-offered': [OFFERED],
  'bug-looked': [LOOKED],
  'bug-long': [lookedOf({ look: { finding: LONG_FINDING, readTask: READ_TASK } })],
  'bug-no-cause': [NO_CAUSE],
  'bug-failed': [FAILED],
  'bug-next': [
    lookedOf({
      look: {
        finding: FINDING,
        readTask: READ_TASK,
        task: { key: 'LED-31', url: 'https://linear.app/harborline/issue/LED-31' },
      },
    }),
  ],
  'bug-task': [LOOKED],
  'bug-session': [LOOKED],
  'bug-marks': [LOOKED],
};

export const TEAM_MARKED_LOOKS: ReadonlyArray<ReadonlyArray<TeamChatTurn>> = [[LOOKING], [OFFERED]];
