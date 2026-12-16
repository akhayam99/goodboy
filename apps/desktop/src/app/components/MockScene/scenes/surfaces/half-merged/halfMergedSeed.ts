import {
  brandId,
  type IsoDateTime,
  type MountId,
  type MountPullRequestLink,
  type ProjectId,
  type SessionId,
  type SessionProjectMount,
} from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { seedBoardScene } from '../../BoardScene';

export const HALF_MERGED_SESSION_ID = brandId<SessionId>({ value: 'mock-half-merged-session' });

const LEDGER_ID = brandId<ProjectId>({ value: 'mock-board-project-ledger-core' });

const STAMP = brandId<IsoDateTime>({ value: new Date(Date.now() - 3_600_000).toISOString() });

type BranchParams = {
  readonly branch: string;
  readonly number: number;
  readonly state: MountPullRequestLink['state'];
};

const mountIdOf = ({ branch }: Pick<BranchParams, 'branch'>): MountId =>
  brandId<MountId>({ value: `mock-half-merged-${branch.replaceAll('/', '-')}` });

const mountOf = ({ branch }: Pick<BranchParams, 'branch'>): SessionProjectMount => ({
  mountId: mountIdOf({ branch }),
  sessionId: HALF_MERGED_SESSION_ID,
  projectId: LEDGER_ID,
  mountName: 'ledger-core',
  worktreePath: `~/code/harborline/ledger-core/${branch}`,
  lastWorktreePath: null,
  repoRoot: '~/code/harborline/ledger-core',
  branch,
  baseBranch: 'main',
  parallelIndex: 0,
  isAttached: true,
  diskState: 'present',
  revision: 1,
});

const linkOf = ({ branch, number, state }: BranchParams): MountPullRequestLink => ({
  id: `mock-half-merged-link-${number}`,
  mountId: mountIdOf({ branch }),
  provider: 'github',
  host: 'github.com',
  repoSlug: 'harborline/ledger-core',
  prNumber: number,
  headBranch: branch,
  baseBranch: 'main',
  url: `https://github.com/harborline/ledger-core/pull/${number}`,
  state,
  snapshot: null,
  mergedHeadSha: null,
  mergedAt: state === 'merged' ? STAMP : null,
  lastObservedAt: STAMP,
  createdAt: STAMP,
  updatedAt: STAMP,
});

const BRANCHES: ReadonlyArray<BranchParams> = [
  { branch: 'feat/acme-card', number: 63, state: 'draft' },
  { branch: 'ak/acme-card-flag', number: 92, state: 'merged' },
];

export const seedHalfMerged = (): void => {
  seedBoardScene();
  const state = useAppStore.getState();
  const [base] = state.sessions;
  if (base === undefined) {
    return;
  }
  useAppStore.setState({
    sessions: [
      {
        ...base,
        id: HALF_MERGED_SESSION_ID,
        goal: 'Acme appointment card',
        state: { kind: 'idle', lastActivityAt: STAMP },
        workflowRuns: [],
        contextSlots: [],
        createdAt: STAMP,
        updatedAt: STAMP,
      },
      ...state.sessions,
    ],
    sessionProjectMounts: {
      ...state.sessionProjectMounts,
      [HALF_MERGED_SESSION_ID]: BRANCHES.map(mountOf),
    },
    mountPrLinks: {
      ...state.mountPrLinks,
      ...Object.fromEntries(BRANCHES.map((branch) => [mountIdOf(branch), linkOf(branch)])),
    },
  });
};
