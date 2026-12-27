import { brandId, type AgentId, type PrCheckRun, type ProviderRunId } from '@goodboy/types';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { BoardShellScene } from './BoardShellScene';

type RecordParams = {
  readonly session: string;
  readonly path: string;
};

const CREATED_AT = 1_700_000_000_000;

const sessionIdOf = ({ session }: Pick<RecordParams, 'session'>): SessionId =>
  brandId<SessionId>({ value: `mock-board-session-${session}` });

const recordOf = ({ session, path }: RecordParams) => ({
  id: `worktree-${session}`,
  sessionId: sessionIdOf({ session }),
  worktreePath: path,
  branch: `hl/${session}`,
  parallelIndex: 0,
  createdAt: CREATED_AT,
});

const RECORDS = [
  { session: 'payout-export', path: '~/code/harborline/ledger-core-backfill' },
  { session: 'checkout-retry', path: '~/code/harborline/ledger-core-postings' },
  { session: 'settlement-rounding', path: '~/code/harborline/ledger-core-rounding-bulk' },
  { session: 'admin-pagination', path: '~/code/harborline/payments-api-fix-duplicate-credit' },
  { session: 'reconciliation-export', path: '~/code/harborline/ledger-core-rounding' },
  { session: 'signing-secret', path: '~/code/harborline/payments-api-backfill' },
].map(recordOf);

const RUNS: ReadonlyArray<PrCheckRun> = ['build', 'lint', 'unit', 'journeys', 'types'].map(
  (name) => ({ name, conclusion: 'success', detailsUrl: null, durationMs: 42_000 }),
);

const AGENT_ID = brandId<AgentId>({ value: 'mock-board-agent-export-implementer' });
const RUN_ID = brandId<ProviderRunId>({ value: 'mock-board-run-payout-export' });
const RETRY_AGENT_ID = brandId<AgentId>({ value: 'mock-board-agent-retry-implementer' });
const RETRY_RUN_ID = brandId<ProviderRunId>({ value: 'mock-board-provider-run-checkout-retry' });

const seedFacts = (): void => {
  const reviewed = sessionIdOf({ session: 'admin-pagination' });
  useAppStore.setState((state) => {
    const github = state.sessionGithub[reviewed];
    return {
      sessionWorktreeRecords: Object.fromEntries(RECORDS.map((row) => [row.sessionId, [row]])),
      ...(github !== undefined && {
        sessionGithub: {
          ...state.sessionGithub,
          [reviewed]: {
            ...github,
            detail: {
              prNumber: 318,
              comments: [],
              reviews: [],
              reviewRequests: [],
              checks: RUNS,
            },
          },
        },
      }),
      runRouting: {
        ...state.runRouting,
        [AGENT_ID]: {
          [RUN_ID]: { provider: 'codex', model: 'gpt-5.5', effort: null, route: null },
        },
        [RETRY_AGENT_ID]: {
          [RETRY_RUN_ID]: {
            provider: 'anthropic',
            model: 'claude-sonnet-5',
            effort: null,
            route: null,
          },
        },
      },
    };
  });
};

export const BoardFactsScene = () => <BoardShellScene afterSeed={seedFacts} />;
