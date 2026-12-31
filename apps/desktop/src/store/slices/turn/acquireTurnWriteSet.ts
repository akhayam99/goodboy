import type { AgentId, SessionId, TurnState } from '@goodboy/types';
import { cancelWriteSet } from '../../../features/worktree/cancelWriteSet';
import { acquireWriteSet, releaseWriteSet } from '../../../features/worktree/worktree';
import type { WriteSetLease } from '../../../features/worktree/writeSetTypes';
import { nowIso } from '../project-mounts/nowIso';
import { applyAgentTurnState } from '../sessions/sessionMutators';
import { cancelledWaits } from './folderLease/cancelledWaits';
import { leaseKeeper } from './folderLease/leaseKeeper';
import { putWriterWait } from './folderLease/putWriterWait';
import { claimTurnStart, ensureTurnStartWindow, isTurnStartCancelled } from './turnStartWindow';
import type { GetFn, SetFn, TurnLease } from './types';
import { readOnlyAnswers } from './readOnlyAnswers';
import { writerWaiters } from './writerWaiters';

const WRITER_POLL_MS = 1000;
const LEAD_CHILD_WAIT_LIMIT_MS = 30 * 60 * 1000;

export type WriteSetAcquisition = 'granted' | 'cancelled' | 'timed_out' | 'read_only';

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  sessionId: SessionId;
  agentId: AgentId;
  paths: ReadonlyArray<string>;
  folderName: string | null;
  lease: TurnLease;
  canAnswerReadOnly: boolean;
  isLeadChild: boolean;
  onWaiting: () => Promise<void>;
}>;

export const acquireTurnWriteSet = async ({
  set,
  get,
  sessionId,
  agentId,
  paths,
  folderName,
  lease,
  canAnswerReadOnly,
  isLeadChild,
  onWaiting,
}: Params): Promise<WriteSetAcquisition> => {
  const ask = (): Promise<WriteSetLease> =>
    acquireWriteSet({ paths, holder: agentId, isInLine: true });
  const hold = ({ entries }: WriteSetLease): void => {
    lease.writeSet = entries;
    lease.writeSetHolder = agentId;
    leaseKeeper.keep({ holder: agentId, entries, folderName });
  };
  cancelledWaits.take({ agentId });
  const first = await ask();
  if (first.isGranted) {
    hold(first);
    return 'granted';
  }
  readOnlyAnswers.take({ agentId });
  ensureTurnStartWindow({ agentId });
  const previous: TurnState = get().agentTurnState[agentId] ?? {
    kind: 'idle',
    lastActivityAt: nowIso({}),
  };
  const startedAt = nowIso({});
  applyAgentTurnState(set, sessionId, agentId, { kind: 'starting', startedAt }, startedAt);
  const deadline = isLeadChild ? Date.now() + LEAD_CHILD_WAIT_LIMIT_MS : null;
  let current = first;
  const leave = async (): Promise<void> => {
    putWriterWait({ set, agentId, wait: null });
    applyAgentTurnState(set, sessionId, agentId, previous, nowIso({}));
    const { isGranted, entries } = current;
    await (
      isGranted
        ? releaseWriteSet({ entries, holder: agentId })
        : cancelWriteSet({ paths, holder: agentId })
    ).catch((error: unknown) => console.warn('leaving the line of the folder failed', error));
    writerWaiters.wake();
  };
  const reasonToLeave = (): Exclude<WriteSetAcquisition, 'granted'> | null => {
    if (isTurnStartCancelled({ agentId })) {
      claimTurnStart({ agentId });
      return 'cancelled';
    }
    if (readOnlyAnswers.take({ agentId }) && canAnswerReadOnly) {
      return 'read_only';
    }
    if (deadline !== null && !current.isGranted && Date.now() >= deadline) {
      return 'timed_out';
    }
    return null;
  };
  const showWait = (): void =>
    putWriterWait({
      set,
      agentId,
      wait: {
        sessionId,
        blockedPath: current.blockedPath ?? '',
        blockedBy: current.blockedBy,
        canAnswerReadOnly,
      },
    });
  try {
    showWait();
    await onWaiting();
    while (!current.isGranted) {
      showWait();
      await writerWaiters.wait({ ms: WRITER_POLL_MS });
      const reason = reasonToLeave();
      if (reason !== null) {
        await leave();
        return reason;
      }
      current = await ask();
    }
    const lateReason = reasonToLeave();
    if (lateReason !== null) {
      await leave();
      return lateReason;
    }
  } catch (error) {
    await leave();
    throw error;
  }
  putWriterWait({ set, agentId, wait: null });
  hold(current);
  return 'granted';
};
