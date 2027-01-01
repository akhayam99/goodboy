import { hostActionLabelOf, type HostAction, type HostActionOutcome } from '@goodboy/core/auto';
import { formatError } from '@goodboy/ui';
import type { MountId, SessionId, SessionMountView } from '@goodboy/types';
import { brandId } from '@goodboy/types';
import { branchHeadSha, listProjectBranches } from '../../../../features/worktree/branchCleanup';
import { worktreeBranch, worktreeRemoteHead } from '../../../../features/worktree/worktree';
import { USED_BY_PROJECT_REASON } from '../../../../features/worktree/usedByProjectReason';
import { areasNamedBy } from './areasNamedBy';
import { areaToRename } from './areaToRename';
import { nameOneOfAreas } from './nameOneOfAreas';
import { diskBranchOf as readDiskBranch } from '../mount/diskBranchOf';
import type { AppStore } from '../../../store';
import { CHECK_STATE } from '../../../slices/notifications/errorRecovery';

type RenameAction = Extract<HostAction, Readonly<{ kind: 'renameBranch' }>>;
type DropAction = Extract<HostAction, Readonly<{ kind: 'dropArea' }>>;

type BaseParams = Readonly<{
  getState: () => AppStore;
  sessionId: SessionId;
}>;

type Params = BaseParams &
  Readonly<{
    action: RenameAction | DropAction;
    workMountId: string;
  }>;

type RenameParams = BaseParams &
  Readonly<{
    action: RenameAction;
    workMountId: string;
  }>;

type DropParams = BaseParams &
  Readonly<{
    action: DropAction;
  }>;

type DiskParams = {
  readonly view: SessionMountView;
};

const diskBranchOf = ({ view }: DiskParams): Promise<string | null> =>
  readDiskBranch({ view, readBranch: worktreeBranch });

const renameOutcomeOf = async ({
  getState,
  sessionId,
  action,
  workMountId,
}: RenameParams): Promise<HostActionOutcome> => {
  const label = hostActionLabelOf({ action });
  const views = await getState().loadSessionMounts({ sessionId });
  const area = await areaToRename({ views, action, workMountId, diskBranchOf });
  if (area.kind === 'none') {
    return { kind: 'failed', line: `Could not ${label}: ${area.reason}` };
  }
  const { view } = area;
  const name = view.mountName ?? view.id;
  if (view.branch === action.to && (await diskBranchOf({ view })) === action.to) {
    return { kind: 'already', line: `Already on ${action.to}: ${name}` };
  }
  await getState().renameMountBranch({
    sessionId,
    mountId: brandId<MountId>({ value: view.id }),
    from: action.from,
    to: action.to,
  });
  return { kind: 'done', line: `Renamed the branch ${action.from} to ${action.to} in ${name}` };
};

const dropOutcomeOf = async ({
  getState,
  sessionId,
  action,
}: DropParams): Promise<HostActionOutcome> => {
  const label = hostActionLabelOf({ action });
  const views = await getState().loadSessionMounts({ sessionId });
  const named = areasNamedBy({ views, name: action.mount });
  const [view, other] = named;
  if (view === undefined) {
    return { kind: 'failed', line: `Could not ${label}: no area has that id or name` };
  }
  if (other !== undefined) {
    return {
      kind: 'failed',
      line: `Could not ${label}: more than one area has that name. ${nameOneOfAreas({ views: named })}`,
    };
  }
  const name = view.mountName ?? view.id;
  if (!view.isAttached) {
    return { kind: 'already', line: `Already dropped: ${name}` };
  }
  const branch = (await diskBranchOf({ view })) ?? view.branch;
  const isRunBranch = view.branchOrigin === 'created';
  const worktreePath = view.worktreePath;
  let pushedHead: string | null = null;
  if (worktreePath !== null) {
    try {
      pushedHead = await worktreeRemoteHead({ worktreePath, branch });
    } catch (error) {
      void getState().reportError({
        recovery: CHECK_STATE,
        title: "Couldn't check the remote branch",
        error,
        sessionId,
      });
    }
  }
  const sha = isRunBranch ? await branchHeadSha({ repoRoot: view.repoRoot, branch }) : null;
  const unmounted = await getState().unmountMount({
    sessionId,
    mountId: brandId<MountId>({ value: view.id }),
    requestId: `area-drop:${view.id}:${view.revision}`,
    isRemovalRequired: true,
    onKeptFolder: 'refuse',
    isByLead: true,
  });
  if (unmounted.kept && unmounted.reason === USED_BY_PROJECT_REASON) {
    return {
      kind: 'done',
      line: `Dropped ${name}: unmounted, kept its folder because a project uses it, and kept branch ${branch}`,
    };
  }
  if (unmounted.kept) {
    return {
      kind: 'failed',
      line: `Could not ${label}: the folder stayed (${unmounted.reason ?? 'unknown reason'})`,
    };
  }
  if (!isRunBranch) {
    return {
      kind: 'done',
      line: `Dropped ${name}: unmounted and removed its folder, kept branch ${branch} that it did not create`,
    };
  }
  if (pushedHead === null || pushedHead !== '') {
    return {
      kind: 'done',
      line: `Dropped ${name}: unmounted and removed its folder, kept branch ${branch} that is pushed or could not be checked`,
    };
  }
  if (sha === null) {
    return {
      kind: 'done',
      line: `Dropped ${name}: unmounted and removed its folder, branch ${branch} was already gone`,
    };
  }
  try {
    const scan = await listProjectBranches({ repoRoot: view.repoRoot, base: view.baseBranch });
    const found = scan.branches.find((candidate) => candidate.name === branch);
    if (found === undefined || found.sha !== sha || !found.isSafeToDelete) {
      const state = found?.mergeState.kind;
      const reason =
        state === 'not-merged' || state === 'merged-then'
          ? 'because it has commits that are on no remote'
          : 'because it could not be told empty';
      return {
        kind: 'done',
        line: `Dropped ${name}: unmounted and removed its folder, kept branch ${branch} ${reason}`,
      };
    }
    const { kept } = await getState().deleteBranches({
      targets: [{ projectId: view.projectId, branch, sha, sessionId, alsoOrigin: false }],
    });
    if (kept.length > 0) {
      return {
        kind: 'done',
        line: `Dropped ${name}: unmounted and removed its folder, kept branch ${branch}: ${kept.join(' ')}`,
      };
    }
  } catch (error) {
    return {
      kind: 'done',
      line: `Dropped ${name}: unmounted and removed its folder, kept branch ${branch}: ${formatError(error)}`,
    };
  }
  return {
    kind: 'done',
    line: `Dropped ${name}: unmounted, removed its folder and deleted its empty branch ${branch}, listed under deleted branches`,
  };
};

export const performAreaAction = async ({
  getState,
  sessionId,
  action,
  workMountId,
}: Params): Promise<HostActionOutcome> => {
  const label = hostActionLabelOf({ action });
  try {
    if (action.kind === 'renameBranch') {
      return await renameOutcomeOf({ getState, sessionId, action, workMountId });
    }
    return await dropOutcomeOf({ getState, sessionId, action });
  } catch (error) {
    return { kind: 'failed', line: `Could not ${label}: ${formatError(error)}` };
  }
};
