import { useEffect, useMemo, useState } from 'react';
import { brandId, type MountId, type ProjectId } from '@goodboy/types';
import type { HistoryRun } from '../../../../../store/slices/history/types';
import type { MountRowView } from '../../../../../store/slices/project-mounts/mountRowModel';
import { useAppStore } from '../../../../../store';
import { applyDocumentTheme } from '../../../../../shared/lib/theme';
import { usePointerHold } from '../../../../../shared/hooks/usePointerHold';
import type { BranchFacts } from '../../../../../features/session/central/branches/branchFactsOf';
import { branchEntriesOf } from '../../../../../features/session/central/branches/branchStoryOf';
import { branchBoardOf } from '../../../../../features/session/central/board/branchBoardOf';
import { BranchList } from '../../../../../features/session/components/BranchList';
import type { BranchBoardView } from '../../../../../features/session/components/BranchList/useBranchBoard';
import { SESSION } from '../activityRunSeed';
import { mockSceneIpc } from '../mockSceneIpc';

type Props = {
  readonly theme: 'dark' | 'light';
};

type RequestSeed = Partial<NonNullable<BranchFacts['request']>>;

type CaseSeed = Readonly<{
  id: string;
  branch: string;
  project: string;
  request: RequestSeed | null;
  facts?: Partial<Pick<BranchFacts, 'behind' | 'isReadFailed' | 'isUnread' | 'isFinished'>>;
  status?: BranchFacts['status'];
}>;

const WIDTH = 920;

const REBASING: BranchFacts['status'] = {
  ahead: 2,
  changedFiles: 0,
  isRebasing: true,
  push: { kind: 'not-pushed', commits: 2 },
};

const NOT_PUSHED: BranchFacts['status'] = { ...REBASING, isRebasing: false };

const CASES: ReadonlyArray<CaseSeed> = [
  {
    id: 'conflicts',
    branch: 'nw/ledger-rounding',
    project: 'ledger-core',
    request: { checks: 'success', isMergeable: false },
    facts: { behind: 3 },
  },
  {
    id: 'failing',
    branch: 'nw/payout-export',
    project: 'payments-api',
    request: { checks: 'failure' },
  },
  {
    id: 'stopped',
    branch: 'nw/ledger-credits',
    project: 'ledger-core',
    request: null,
    status: REBASING,
  },
  {
    id: 'running',
    branch: 'nw/ledger-retry',
    project: 'ledger-core',
    request: { checks: 'pending' },
  },
  {
    id: 'ready',
    branch: 'nw/retry-budget',
    project: 'notify-relay',
    request: { noun: '!', number: 44, checks: 'success' },
  },
  {
    id: 'changes',
    branch: 'nw/webhook-replay',
    project: 'notify-relay',
    request: { noun: '!', number: 41, reviewDecision: 'changes_requested' },
  },
  {
    id: 'local',
    branch: 'nw/event-id-backfill',
    project: 'payments-api',
    request: null,
    status: NOT_PUSHED,
  },
  {
    id: 'unread',
    branch: 'nw/settlement-digest',
    project: 'payments-api',
    request: null,
    facts: { isUnread: true },
  },
  {
    id: 'failed',
    branch: 'nw/tenant-limits',
    project: 'payments-api',
    request: null,
    facts: { isReadFailed: true },
  },
  {
    id: 'closed',
    branch: 'nw/statement-backfill',
    project: 'ledger-core',
    request: { checks: 'success' },
  },
  {
    id: 'merged',
    branch: 'nw/rounding-drift',
    project: 'ledger-core',
    request: { number: 198, state: 'merged' },
    facts: { isFinished: true },
  },
];

type FactsParams = {
  readonly seed: CaseSeed;
};

type IdParams = {
  readonly id: string;
};

const mountIdOf = ({ id }: IdParams): MountId =>
  brandId<MountId>({ value: `mock-rows-mount-${id}` });

const factsOf = ({ seed }: FactsParams): BranchFacts => ({
  mountId: mountIdOf({ id: seed.id }),
  mountPath: `/wt/${seed.id}`,
  projectId: brandId<ProjectId>({ value: `mock-rows-project-${seed.project}` }),
  projectName: seed.project,
  branch: seed.branch,
  baseBranch: 'main',
  request:
    seed.request === null
      ? null
      : {
          noun: '#',
          number: 412,
          url: 'https://example.test/pull/412',
          isDraft: false,
          state: 'open',
          checksWord: null,
          checks: null,
          reviewDecision: null,
          isMergeable: true,
          isChecksAbsent: false,
          isReviewOptional: false,
          ...seed.request,
        },
  behind: null,
  isStale: false,
  checkedAgo: null,
  liveCount: 0,
  liveTitle: null,
  isFinished: false,
  status: seed.status ?? null,
  series: null,
  ...seed.facts,
});

const STOPPED_MOUNT = mountIdOf({ id: 'stopped' });

const stoppedRunOf = (): HistoryRun => ({
  sessionId: SESSION.id,
  mountId: STOPPED_MOUNT,
  origin: 'rebase',
  phase: 'stopped',
  planId: null,
  agentId: null,
  copyPath: null,
  stop: { reason: 'conflict', message: 'Two files conflict', files: [], sha: null },
  result: null,
  backupRef: null,
  remoteSha: null,
  holder: null,
  progress: null,
  applied: null,
  identity: null,
  movedHead: null,
  threadShas: [],
  commitCount: null,
  updatedAt: 0,
});

const closedRowOf = (): MountRowView => ({
  mountId: mountIdOf({ id: 'closed' }),
  projectId: brandId<ProjectId>({ value: 'mock-rows-project-ledger-core' }),
  projectName: 'ledger-core',
  projectKind: 'repo',
  mountName: 'ledger-core',
  branch: 'nw/statement-backfill',
  isAttached: false,
  isOnDisk: true,
  worktreePath: null,
  repoRoot: '/repo/ledger-core',
  baseBranch: 'main',
  revision: 1,
  lastWorktreePath: '/wt/closed',
  isMainCheckout: false,
  parallelIndex: 0,
  request: null,
  series: null,
  isFinished: false,
  observation: null,
  observedBranchHolder: null,
});

const NO_IDS: ReadonlySet<MountId> = new Set();

export const BranchRowsScene = ({ theme }: Props) => {
  const [isReady, setIsReady] = useState(false);
  const hold = usePointerHold();
  useEffect(() => {
    applyDocumentTheme({ theme });
    mockSceneIpc(() => null);
    useAppStore.setState({ historyRuns: { [STOPPED_MOUNT]: stoppedRunOf() } });
    setIsReady(true);
  }, [theme]);
  const view = useMemo((): BranchBoardView => {
    const facts = CASES.map((seed) => factsOf({ seed }));
    const board = branchBoardOf({
      session: SESSION,
      branches: facts,
      asks: [],
      agents: [],
      leads: [],
    });
    const { live, finished } = branchEntriesOf({ facts, detailByMountId: new Map() });
    return {
      board,
      entryByRowId: new Map([...live, ...finished].map((entry) => [entry.fact.mountId, entry])),
      newRowIds: new Set([mountIdOf({ id: 'ready' })]),
      leads: [],
    };
  }, []);
  if (!isReady) {
    return null;
  }
  return (
    <div data-shot style={{ width: WIDTH }} className="bg-background p-inset">
      <BranchList
        session={SESSION}
        view={view}
        mountRows={[closedRowOf()]}
        statusOf={() => null}
        isRebaseInNext={false}
        failedMountIds={new Set([mountIdOf({ id: 'failed' })])}
        retryingMountIds={NO_IDS}
        onRetryRead={() => undefined}
        hold={hold}
      />
    </div>
  );
};
