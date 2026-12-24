import { getCapabilities } from '@goodboy/core/providers';
import { brandId, type AgentId, type MountId } from '@goodboy/types';
import { liveMounts } from '../../../../../features/overlap/liveMounts';
import type { HistoryRun } from '../../../../../store/slices/history/types';
import type { CaseWorld } from './caseWorld';
import type { MountSceneParams } from './mountSceneParams';
import { mountSpecsOf } from './mountSpecsOf';
import { mountWorldOf } from './mountWorldOf';

type Scene = (params: MountSceneParams) => CaseWorld;

const usual: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  return mountWorldOf({ fx, specs: [s1, s2, s3] });
};

const withoutRequest: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  const { request: _request, ...fresh } = s2;
  return mountWorldOf({ fx, specs: [s1, fresh, s3] });
};

const rebasing: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  return mountWorldOf({ fx, specs: [s1, { ...s2, isRebasing: true, unmerged: 2 }, s3] });
};

const conflicted: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  const mountId = brandId<MountId>({ value: s2.id });
  const run: HistoryRun = {
    sessionId: fx.s2.id,
    mountId,
    origin: 'rebase',
    phase: 'stopped',
    planId: null,
    agentId: brandId<AgentId>({ value: fx.a2.id }),
    copyPath: null,
    stop: { reason: 'conflict', message: 'Rebase stopped', files: ['src/webhook.ts'], sha: null },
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
    rebaseConflict: {
      ontoRef: null,
      baseBranch: 'main',
      head: 'c0ffee1',
      autoAgentId: null,
      isHere: true,
    },
    updatedAt: Date.UTC(2026, 11, 15, 10, 0),
  };
  return mountWorldOf({
    fx,
    specs: [s1, { ...s2, isRebasing: true, unmerged: 1 }, s3],
    extra: {
      historyRuns: { [s2.id]: run },
      providers: [
        {
          id: 'anthropic',
          binary: 'claude',
          capabilities: getCapabilities({ id: 'anthropic' }),
          connection: 'connected',
          version: null,
          identity: 'eval-account',
          label: 'anthropic',
          error: null,
          docsUrl: '',
        },
      ],
    },
  });
};

const merged: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  return mountWorldOf({
    fx,
    specs: [s1, { ...s2, request: 'merged', behind: 0, unpushed: 0 }, s3],
    extra: { agentTurnState: {} },
  });
};

const twoMerged: Scene = ({ fx }) => {
  const { s1, s2, s3, s2Ledger } = mountSpecsOf({ fx });
  return mountWorldOf({
    fx,
    specs: [
      s1,
      { ...s2, request: 'merged', behind: 0, unpushed: 0 },
      s3,
      { ...s2Ledger, request: 'merged', behind: 0 },
    ],
    extra: { agentTurnState: {} },
  });
};

const twoBehind: Scene = ({ fx }) => {
  const { s1, s2, s3, s2Ledger } = mountSpecsOf({ fx });
  return mountWorldOf({ fx, specs: [s1, s2, s3, s2Ledger] });
};

const threeProjects: Scene = ({ fx }) => {
  const { s1, s2, s3, s2Ledger, s2Notify } = mountSpecsOf({ fx });
  return mountWorldOf({ fx, specs: [s1, s2, s3, s2Ledger, s2Notify] });
};

const closed: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  return mountWorldOf({ fx, specs: [s1, { ...s2, isDetached: true }, s3] });
};

const branchGone: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  return mountWorldOf({
    fx,
    specs: [s1, { ...s2, isDetached: true }, s3],
    extra: { mountBranchGone: { [s2.id]: { restorableBranchId: 'deleted-webhook-retry' } } },
  });
};

const commented: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  return mountWorldOf({ fx, specs: [s1, { ...s2, commentCount: 2 }, s3] });
};

const overlapping: Scene = ({ fx }) => {
  const { s1, s2, s3 } = mountSpecsOf({ fx });
  const rowOf = ({ id, sessionId, branch, createdAt, paths }: RowParams) => ({
    mountId: id,
    sessionId,
    projectId: fx.payments.id,
    branch,
    createdAt,
    port: null,
    hasFixedPort: false,
    paths,
  });
  return mountWorldOf({
    fx,
    specs: [s1, s2, s3],
    invoke: {
      overlap_read: () => [
        rowOf({
          id: s2.id,
          sessionId: fx.s2.id,
          branch: s2.branch,
          createdAt: 2,
          paths: ['src/webhook.ts', 'src/retryPolicy.ts'],
        }),
        rowOf({
          id: s3.id,
          sessionId: fx.s3.id,
          branch: s3.branch,
          createdAt: 1,
          paths: ['src/webhook.ts'],
        }),
      ],
    },
    after: () => liveMounts.refresh(),
  });
};

type RowParams = {
  readonly id: string;
  readonly sessionId: string;
  readonly branch: string;
  readonly createdAt: number;
  readonly paths: ReadonlyArray<string>;
};

export const MOUNT_BRANCH_SCENES: Readonly<Record<string, Scene>> = {
  'mount.push': usual,
  'mount.rebase': usual,
  'mount.openPullRequest': usual,
  'mount.openDiff': usual,
  'mount.openTerminal': usual,
  'mount.openInEditor': usual,
  'mount.openInTerminalApp': usual,
  'mount.browseFiles': usual,
  'mount.copySetupFiles': usual,
  'mount.close': usual,
  'mount.closeKeepFolder': usual,
  'mount.rewriteHistory': usual,
  'mount.putTaskOnBranch': usual,
  'mount.createPullRequest': withoutRequest,
  'mount.abortRebase': rebasing,
  'mount.resolveRebaseWithAuto': conflicted,
  'mount.cleanUp': merged,
  'mount.forget': closed,
  'mount.reopen': closed,
  'mount.removeGone': branchGone,
  'mount.restoreBranch': branchGone,
  'mount.openReview': commented,
  'mount.mergeOrder': overlapping,
  'diff.push': usual,
  'diff.restoreBackup': usual,
  'diff.changeBase': withoutRequest,
  'diff.continueRebase': rebasing,
  'diff.removeWorktree': merged,
  'diff.archiveSession': merged,
  'session.diff': usual,
  'session.editor': usual,
  'session.terminalApp': usual,
  'session.openWorktreeTerminal': usual,
  'session.cleanUpMerged': twoMerged,
  'session.rebaseAll': twoBehind,
  'agent.changes': usual,
  'project.detach': threeProjects,
  'terminal.run': threeProjects,
};
