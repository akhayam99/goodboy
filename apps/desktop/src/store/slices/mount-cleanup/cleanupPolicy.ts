import type { MonitorProcess } from '@goodboy/core/monitoring';
import type {
  MountCleanupDecision,
  MountDiskState,
  MountId,
  ResolveAttemptPhase,
  SessionId,
  WorktreeRemovalMode,
  WorktreeRemovalReason,
} from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { terminalsInFolder } from '../../../features/terminal/terminalsInFolder';
import { ANOTHER_REPOSITORY_REASON } from '../../../features/worktree/anotherRepositoryReason';
import { COMMITS_ON_NO_BRANCH_REASON } from '../../../features/worktree/commitsOnNoBranchReason';
import { IGNORED_FILES_REASON } from '../../../features/worktree/ignoredFilesReason';
import { PLACE_AWAY_REASON } from '../../../features/worktree/placeAwayReason';
import { USED_BY_PROJECT_REASON } from '../../../features/worktree/usedByProjectReason';
import { removeWorktreeChecked } from '../../../features/worktree/worktree';
import type { AppState } from '../../types';
import { isPathInside } from '../../../shared/utils/nativePath/isPathInside';
import type { CleanupTarget, GetFn } from './types';
import { sessionById } from '../sessions/sessionIndex';

export type MountCleanupResult = {
  readonly decision: MountCleanupDecision;
  readonly diskState: MountDiskState;
};

export type MountCleanupBlocker = 'agent-running' | 'terminal-open' | 'process-running';

type BlockerState = Pick<
  AppState,
  | 'sessions'
  | 'terminalTabs'
  | 'sessionPhaseRuns'
  | 'agentTurnDestination'
  | 'sessionResolveAttempts'
  | 'monitorSnapshot'
>;

type BlockerParams = {
  readonly state: BlockerState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
  readonly worktreePath: string;
};

type MountParams = {
  readonly state: BlockerState;
  readonly sessionId: SessionId;
  readonly mountId: MountId;
};

type CleanupParams = {
  readonly get: GetFn;
  readonly target: CleanupTarget;
  readonly keepDirectory?: boolean;
  readonly mode?: WorktreeRemovalMode;
  readonly isFromStorage?: boolean;
};

const LEASING_ATTEMPT_PHASES: ReadonlyArray<ResolveAttemptPhase> = ['running', 'waiting'];

export const MOUNT_CLEANUP_BLOCKER_REASON = {
  'agent-running': 'an agent is still writing to this mount',
  'terminal-open': 'a terminal is open in the worktree',
  'process-running': 'a process is running in the worktree',
} satisfies Record<MountCleanupBlocker, string>;

const holdsTurn = ({ state, sessionId, mountId }: MountParams): boolean => {
  const session = sessionById(state.sessions, sessionId);
  const runState = session?.state?.kind;
  if (runState !== 'running' && runState !== 'starting') {
    return false;
  }
  const running = (state.sessionPhaseRuns?.[sessionId] ?? []).filter(
    (agent) => agent.status === 'running',
  );
  if (running.length === 0) {
    return true;
  }
  return running.some((agent) => {
    const destination = state.agentTurnDestination?.[agent.id] ?? null;
    if (destination === null) {
      return true;
    }
    return destination.kind === 'mount' && destination.mountId === mountId;
  });
};

const holdsAttempt = ({ state, sessionId, mountId }: MountParams): boolean =>
  (state.sessionResolveAttempts?.[sessionId] ?? []).some((attempt) => {
    if (!LEASING_ATTEMPT_PHASES.includes(attempt.phase)) {
      return false;
    }
    return attempt.mountTarget === null || attempt.mountTarget.mountId === mountId;
  });

type WorktreeProcessesParams = {
  readonly snapshot: BlockerState['monitorSnapshot'];
  readonly worktreePath: string;
};

export const processesInWorktree = ({
  snapshot,
  worktreePath,
}: WorktreeProcessesParams): ReadonlyArray<MonitorProcess> => {
  if (snapshot === null || snapshot === undefined || worktreePath === '') {
    return [];
  }
  return snapshot.processes.filter(
    (process) => process.cwd !== null && isPathInside({ path: process.cwd, root: worktreePath }),
  );
};

export const mountCleanupBlockers = ({
  state,
  sessionId,
  mountId,
  worktreePath,
}: BlockerParams): ReadonlyArray<MountCleanupBlocker> => {
  const blockers: Array<MountCleanupBlocker> = [];
  if (holdsTurn({ state, sessionId, mountId }) || holdsAttempt({ state, sessionId, mountId })) {
    blockers.push('agent-running');
  }
  const terminals = terminalsInFolder({
    tabs: state.terminalTabs ?? {},
    path: worktreePath,
    mountId,
  });
  if (terminals.length > 0) {
    blockers.push('terminal-open');
  }
  if (processesInWorktree({ snapshot: state.monitorSnapshot, worktreePath }).length > 0) {
    blockers.push('process-running');
  }
  return blockers;
};

type RemovalReasonParams = {
  readonly reasons: ReadonlyArray<WorktreeRemovalReason>;
};

const REASON_WORDS: Readonly<Partial<Record<WorktreeRemovalReason, string>>> = {
  'ignored-files': IGNORED_FILES_REASON,
  'commits-on-no-branch': COMMITS_ON_NO_BRANCH_REASON,
  'different-repository': ANOTHER_REPOSITORY_REASON,
  'place-away': PLACE_AWAY_REASON,
  'used-by-project': USED_BY_PROJECT_REASON,
};

const removalReasonOf = ({ reasons }: RemovalReasonParams): string =>
  reasons.map((reason) => REASON_WORDS[reason] ?? reason).join(', ');

export const cleanupMountDirectory = async ({
  get,
  target,
  keepDirectory = false,
  mode = 'safe',
  isFromStorage = false,
}: CleanupParams): Promise<MountCleanupResult> => {
  const path = target.worktreePath;
  const kept = (reason: string): MountCleanupResult => ({
    decision: { kind: 'kept', path, reason },
    diskState: target.diskState,
  });
  if (keepDirectory) {
    return kept('directory kept on request');
  }
  if (!target.isRepoProject) {
    return kept('folder projects keep their directory');
  }
  const blockers = mountCleanupBlockers({
    state: get(),
    sessionId: target.sessionId,
    mountId: target.mountId,
    worktreePath: path,
  });
  if (blockers.length > 0) {
    return kept(blockers.map((blocker) => MOUNT_CLEANUP_BLOCKER_REASON[blocker]).join(', '));
  }
  try {
    const result = await removeWorktreeChecked({
      repoPath: target.repoRoot,
      worktreePath: path,
      mode,
      ...(isFromStorage ? { isFromStorage } : {}),
    });
    if (result.kind === 'kept') {
      return {
        decision: { kind: 'kept', path, reason: removalReasonOf({ reasons: result.reasons }) },
        diskState: 'present',
      };
    }
    return {
      decision: { kind: result.kind, path },
      diskState: result.kind === 'missing' ? 'missing' : 'removed',
    };
  } catch (error) {
    return {
      decision: { kind: 'failed', path, reason: formatError(error) },
      diskState: 'present',
    };
  }
};
