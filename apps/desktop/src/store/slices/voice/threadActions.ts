import { foldVoiceSummary } from '@goodboy/core/voice';
import { listVoiceThreads, saveVoiceThread } from '@goodboy/db/voice-thread';
import type { VoiceThreadRecord } from '@goodboy/types';
import { foldableTurnsOf } from '../../../features/voice/thread/foldableTurnsOf';
import { freshThread } from '../../../features/voice/thread/freshThread';
import { nextThread } from '../../../features/voice/thread/nextThread';
import { tauriDatabase } from '../../../shared/lib/db';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { NOTHING_CHANGED, READ_FAILED } from '../notifications/errorRecovery';
import type { GetFn, RecordVoiceTurnParams, SetFn, VoiceThreadTargetParams } from './types';
import { voiceModelComplete } from './voiceModelComplete';

const FOLD_KEY = 'voice-thread-fold';
const LOAD_KEY = 'voice-thread-load';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly latest: LatestOnly;
};

type WorkParams<T> = {
  readonly work: () => Promise<T>;
};

type SaveParams = {
  readonly thread: VoiceThreadRecord;
};

type FoldParams = VoiceThreadTargetParams & {
  readonly threadId: string;
};

export const createThreadActions = ({ set, get, latest }: Deps) => {
  let queue: Promise<unknown> = Promise.resolve();
  const settled = (): void => undefined;
  const serial = <T>({ work }: WorkParams<T>): Promise<T> => {
    const next = queue.then(work, work);
    queue = next.then(settled, settled);
    return next;
  };

  const save = async ({ thread }: SaveParams): Promise<boolean> => {
    try {
      await saveVoiceThread({ db: tauriDatabase, record: thread });
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't save the voice conversation",
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-thread',
      });
      return false;
    }
    set({ voiceThread: thread });
    return true;
  };

  const foldVoiceThread = async ({ workspaceId, threadId }: FoldParams): Promise<boolean> => {
    const claim = latest.claim({ key: FOLD_KEY });
    const thread = get().voiceThread;
    if (thread === null || thread.id !== threadId) {
      return false;
    }
    const turns = foldableTurnsOf({ thread });
    if (turns.length === 0) {
      return false;
    }
    const complete = voiceModelComplete({
      set,
      get,
      sessionId: null,
      workspaceId,
      shouldStop: () => !claim.isCurrent(),
      onRun: () => undefined,
    });
    const summary = await foldVoiceSummary({ summary: thread.summary, turns, complete }).catch(
      (error: unknown) => {
        void get().reportError({
          title: "Couldn't shorten the voice conversation",
          error,
          severity: 'warning',
          recovery: NOTHING_CHANGED,
          coalesceKey: 'voice-thread-fold',
          isRead: true,
          workspaceId,
        });
        return null;
      },
    );
    if (summary === null || !claim.isCurrent()) {
      return false;
    }
    const folded = new Set(turns.map((turn) => turn.id));
    return serial({
      work: async () => {
        const current = get().voiceThread;
        if (current === null || current.id !== threadId) {
          return false;
        }
        return save({
          thread: {
            ...current,
            summary,
            turns: current.turns.filter((turn) => !folded.has(turn.id)),
          },
        });
      },
    });
  };

  const loadVoiceThread = async ({ workspaceId }: VoiceThreadTargetParams): Promise<boolean> => {
    const claim = latest.claim({ key: LOAD_KEY });
    return serial({
      work: async () => {
        if (get().voiceThread?.workspaceId === workspaceId) {
          return true;
        }
        try {
          const [latestThread] = await listVoiceThreads({ db: tauriDatabase, workspaceId });
          if (claim.isCurrent()) {
            set({ voiceThread: latestThread ?? null });
          }
          return true;
        } catch (error: unknown) {
          void get().reportError({
            title: "Couldn't read the voice conversation",
            error,
            recovery: READ_FAILED,
            coalesceKey: 'voice-thread-read',
          });
          return false;
        }
      },
    });
  };

  const recordVoiceTurn = async ({
    workspaceId,
    turn,
  }: RecordVoiceTurnParams): Promise<boolean> => {
    const saved = await serial({
      work: async () => {
        const thread = nextThread({
          thread: get().voiceThread,
          workspaceId,
          turn,
          now: Date.now(),
        });
        return (await save({ thread })) ? thread : null;
      },
    });
    if (saved === null) {
      return false;
    }
    if (foldableTurnsOf({ thread: saved }).length > 0) {
      void foldVoiceThread({ workspaceId, threadId: saved.id });
    }
    return true;
  };

  const startVoiceTopic = async ({ workspaceId }: VoiceThreadTargetParams): Promise<boolean> =>
    serial({ work: () => save({ thread: freshThread({ workspaceId, now: Date.now() }) }) });

  return { loadVoiceThread, recordVoiceTurn, startVoiceTopic, foldVoiceThread };
};
