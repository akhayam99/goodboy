import type { AgentId, Project, SessionId } from '@goodboy/types';
import { nowIso } from '../../project-mounts/nowIso';
import { applyAgentTurnState } from '../../sessions/sessionMutators';
import { inPlaceSnapshot, type FirstCopyProgress } from '../inPlaceSnapshot';
import { claimTurnStart, ensureTurnStartWindow, isTurnStartCancelled } from '../turnStartWindow';
import type { GetFn, SetFn } from '../types';
import { releaseUnstartedTurn } from '../unstartedTurn/releaseUnstartedTurn';
import { writerWaiters } from '../writerWaiters';
import { putWriterWait } from './putWriterWait';

type WaitingParams = Readonly<{ folderName: string }>;

type Params = Readonly<{
  set: SetFn;
  get: GetFn;
  sessionId: SessionId;
  agentId: AgentId;
  folders: ReadonlyArray<Project>;
  onWaiting: (params: WaitingParams) => Promise<void>;
}>;

type ShowParams = Readonly<{
  folder: Project;
  progress: FirstCopyProgress | null;
}>;

type CopyOutcome = 'saved' | 'cancelled';

const CANCEL_CHECK_MS = 1000;

export const waitForFirstCopy = async ({
  set,
  get,
  sessionId,
  agentId,
  folders,
  onWaiting,
}: Params): Promise<CopyOutcome> => {
  let isOver = false;
  let saving: Promise<void> | null = null;
  const show = async ({ folder, progress }: ShowParams): Promise<void> => {
    if (isOver) {
      return;
    }
    if (saving === null) {
      ensureTurnStartWindow({ agentId });
      const startedAt = nowIso({});
      applyAgentTurnState(set, sessionId, agentId, { kind: 'starting', startedAt }, startedAt);
      saving = onWaiting({ folderName: folder.name });
    }
    putWriterWait({
      set,
      agentId,
      wait: {
        sessionId,
        blockedPath: folder.rootPath,
        blockedBy: null,
        canAnswerReadOnly: false,
        firstCopy: progress,
      },
    });
    await saving;
  };
  const copyAll = async (): Promise<CopyOutcome> => {
    for (const folder of folders) {
      await inPlaceSnapshot.prepare({
        folder,
        onProgress: ({ progress }) => show({ folder, progress }),
      });
    }
    return 'saved';
  };
  const untilCancelled = async (): Promise<CopyOutcome> => {
    while (!isOver && !isTurnStartCancelled({ agentId })) {
      await writerWaiters.wait({ ms: CANCEL_CHECK_MS });
    }
    return 'cancelled';
  };
  try {
    const outcome = await Promise.race([copyAll(), untilCancelled()]);
    if (outcome === 'cancelled') {
      claimTurnStart({ agentId });
      releaseUnstartedTurn({ set, get, sessionId, agentId });
    }
    return outcome;
  } finally {
    isOver = true;
    if (get().agentWriterWait[agentId]?.firstCopy !== undefined) {
      putWriterWait({ set, agentId, wait: null });
    }
  }
};
