import { brandId, type MountId, type ProjectId, type SessionId } from '@goodboy/types';
import type { StorageFolder } from '../../../../../store/slices/storage/types';
import type { BranchScanEntry } from '../../../../../store/slices/branch-cleanup';
import type { ProjectBranch } from '../../../../../features/worktree/branchCleanup';
import type { CaseWorld } from './caseWorld';
import type { MountSceneParams } from './mountSceneParams';
import type { MountSpec } from './mountSpec';
import { mountSpecsOf } from './mountSpecsOf';
import { mountWorldOf } from './mountWorldOf';

type Scene = (params: MountSceneParams) => CaseWorld;

type FolderParams = {
  readonly spec: MountSpec;
  readonly isKeptByGoodboy?: boolean;
  readonly isKept?: boolean;
};

const folderOf = ({
  spec,
  isKeptByGoodboy = false,
  isKept = false,
}: FolderParams): StorageFolder => ({
  path: spec.path,
  repoRoot: spec.project.rootPath,
  branch: spec.branch,
  origin: isKeptByGoodboy ? 'ledger' : 'in-use',
  why: isKeptByGoodboy ? 'kept-by-goodboy' : 'active-session',
  sessionId: spec.session.id,
  sessionGoal: spec.session.goal,
  mountId: brandId<MountId>({ value: spec.id }),
  revision: 1,
  ledgerId: isKeptByGoodboy ? `ledger-${spec.id}` : null,
  workspaceId: spec.session.workspaceId,
  sessionActivityAt: Date.parse(spec.session.updatedAt),
  sizeBytes: 1024,
  sizedAt: 1,
  facts: {
    path: spec.path,
    exists: true,
    isRegistered: true,
    branch: spec.branch,
    lastCommitAt: 1,
    localOnlyCommits: 0,
    changedFiles: 0,
    changedSample: null,
    ignoredFiles: 0,
    ignoredSample: null,
    reasons: [],
    verdict: 'safe',
  },
  keptAt: isKept ? 1 : null,
  keptUntil: null,
});

type FoldersParams = MountSceneParams & {
  readonly isKept: boolean;
};

const folders = ({ fx, isKept }: FoldersParams): CaseWorld => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  const closed: MountSpec = { ...s2, isDetached: true };
  const parquet: MountSpec = {
    id: 'mount-s4',
    session: fx.s4,
    project: fx.ledger,
    branch: 'nw/parquet-export',
    path: '/w/ledger-core-parquet',
    ahead: 1,
    behind: 0,
    unpushed: 0,
  };
  return mountWorldOf({
    fx,
    specs: [s1, closed, { ...s3, isDetached: true }],
    extra: {
      storageFolders: [
        folderOf({ spec: s1 }),
        folderOf({ spec: closed, isKeptByGoodboy: true, isKept }),
        folderOf({ spec: parquet, isKeptByGoodboy: true }),
      ],
    },
  });
};

const storage: Scene = ({ fx, evalCase }) => folders({ fx, evalCase, isKept: false });

const keptStorage: Scene = ({ fx, evalCase }) => folders({ fx, evalCase, isKept: true });

type BranchParams = {
  readonly name: string;
  readonly isMerged?: boolean;
};

const branchOf = ({ name, isMerged = false }: BranchParams): ProjectBranch => ({
  name,
  sha: 'c0ffee1',
  authorEmail: 'robin@example.com',
  lastCommitAt: Math.floor(Date.UTC(2026, 11, 15) / 1000),
  location: 'on-origin',
  mergeState: isMerged ? { kind: 'no-own-commits' } : { kind: 'not-merged', ahead: 2 },
  isSafeToDelete: isMerged,
  behind: 0,
});

type ScanParams = {
  readonly projectId: ProjectId;
  readonly owned: ReadonlyArray<{ readonly name: string; readonly sessionId: SessionId }>;
  readonly loose: string;
};

const scanOf = ({ projectId, owned, loose }: ScanParams): BranchScanEntry => ({
  status: 'ready',
  scan: {
    userEmail: 'robin@example.com',
    branches: [
      ...owned.map((entry) => branchOf({ name: entry.name })),
      branchOf({ name: loose, isMerged: true }),
    ],
  },
  goodboy: owned.map((entry) => ({ projectId, branch: entry.name, sessionId: entry.sessionId })),
});

const scanned: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  const branchScans: Record<ProjectId, BranchScanEntry> = {
    [fx.ledger.id]: scanOf({
      projectId: fx.ledger.id,
      owned: [{ name: s1.branch, sessionId: fx.s1.id }],
      loose: 'nw/ledger-spike',
    }),
    [fx.payments.id]: scanOf({
      projectId: fx.payments.id,
      owned: [{ name: s2.branch, sessionId: fx.s2.id }],
      loose: 'nw/payout-spike',
    }),
    [fx.notify.id]: scanOf({
      projectId: fx.notify.id,
      owned: [{ name: s3.branch, sessionId: fx.s3.id }],
      loose: 'nw/relay-spike',
    }),
  };
  return mountWorldOf({ fx, specs: [s1, s2, s3], extra: { branchScans } });
};

export const MOUNT_STORAGE_SCENES: Readonly<Record<string, Scene>> = {
  'worktree.reveal': storage,
  'worktree.editor': storage,
  'worktree.terminalApp': storage,
  'worktree.keepDays': storage,
  'worktree.keep': storage,
  'worktree.stopKeeping': keptStorage,
  'worktree.remove': storage,
  'branch.openSession': scanned,
  'branch.delete': scanned,
};
