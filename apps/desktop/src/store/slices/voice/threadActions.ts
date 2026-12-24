import { foldVoiceSummary } from '@goodboy/core/voice';
import { listVoiceThreads, saveVoiceThread } from '@goodboy/db/voice-thread';
import type { VoiceThreadRecord } from '@goodboy/types';
import { foldableTurnsOf } from '../../../features/voice/thread/foldableTurnsOf';
import { freshThread } from '../../../features/voice/thread/freshThread';
import { nextThread } from '../../../features/voice/thread/nextThread';
import { topicsWith } from '../../../features/voice/thread/topicsWith';
import { tauriDatabase } from '../../../shared/lib/db';
import type { LatestOnly } from '../../runtime/state-writes/latestOnly';
import { NOTHING_CHANGED, READ_FAILED } from '../notifications/errorRecovery';
import type {
  GetFn,
  NoteVoicePickParams,
  RecordVoiceTurnParams,
  SetFn,
  VoiceThreadTargetParams,
} from './types';
import { isVoiceBusy } from './isVoiceBusy';
import { untilVoiceIdle } from './untilVoiceIdle';
import { voiceModelComplete } from './voiceModelComplete';

const FOLD_KEY = 'voice-thread-fold';
const LOAD_KEY = 'voice-thread-load';
const CLOSE_KEY = 'voice-thread-close';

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

type CloseParams = VoiceThreadTargetParams & {
  readonly thread: VoiceThreadRecord | null;
  readonly nextId: string;
};

type CompleteParams = VoiceThreadTargetParams & {
  readonly shouldStop: () => boolean;
};

type WarnParams = VoiceThreadTargetParams & {
  readonly threadId: string;
  readonly error: unknown;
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
    set({ voiceThread: thread, voiceTopics: topicsWith({ topics: get().voiceTopics, thread }) });
    return true;
  };

  const warned = new Set<string>();

  const warnFold = ({ workspaceId, threadId, error }: WarnParams): null => {
    if (warned.has(threadId)) {
      return null;
    }
    warned.add(threadId);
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
  };

  const completeFor = ({ workspaceId, shouldStop }: CompleteParams) =>
    voiceModelComplete({
      set,
      get,
      sessionId: null,
      workspaceId,
      shouldStop,
      onRun: () => undefined,
    });

  const closeVoiceThread = async ({
    workspaceId,
    thread,
    nextId,
  }: CloseParams): Promise<boolean> => {
    if (thread === null || thread.id === nextId || thread.turns.length === 0) {
      return false;
    }
    const claim = latest.claim({ key: `${CLOSE_KEY}:${thread.id}` });
    if (
      !(await untilVoiceIdle({
        isBusy: () => isVoiceBusy({ get }),
        isCurrent: () => claim.isCurrent(),
      }))
    ) {
      return false;
    }
    const summary = await foldVoiceSummary({
      summary: thread.summary,
      turns: thread.turns,
      complete: completeFor({ workspaceId, shouldStop: () => !claim.isCurrent() }),
    }).catch((error: unknown) => warnFold({ workspaceId, threadId: thread.id, error }));
    if (summary === null || !claim.isCurrent()) {
      return false;
    }
    const closed: VoiceThreadRecord = { ...thread, summary, turns: [] };
    try {
      await saveVoiceThread({ db: tauriDatabase, record: closed });
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't save the voice conversation",
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-thread',
      });
      return false;
    }
    warned.delete(thread.id);
    set({ voiceTopics: topicsWith({ topics: get().voiceTopics, thread: closed }) });
    return true;
  };

  const foldVoiceThread = async ({ workspaceId, threadId }: FoldParams): Promise<boolean> => {
    const claim = latest.claim({ key: FOLD_KEY });
    if (
      !(await untilVoiceIdle({
        isBusy: () => isVoiceBusy({ get }),
        isCurrent: () => claim.isCurrent(),
      }))
    ) {
      return false;
    }
    const thread = get().voiceThread;
    if (thread === null || thread.id !== threadId) {
      return false;
    }
    const turns = foldableTurnsOf({ thread });
    if (turns.length === 0) {
      return false;
    }
    const complete = completeFor({ workspaceId, shouldStop: () => !claim.isCurrent() });
    const summary = await foldVoiceSummary({ summary: thread.summary, turns, complete }).catch(
      (error: unknown) => warnFold({ workspaceId, threadId, error }),
    );
    if (summary === null || !claim.isCurrent()) {
      return false;
    }
    warned.delete(threadId);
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
          const topics = await listVoiceThreads({ db: tauriDatabase, workspaceId });
          if (claim.isCurrent()) {
            set({ voiceThread: topics[0] ?? null, voiceTopics: topics });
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
        const previous = get().voiceThread;
        const thread = nextThread({ thread: previous, workspaceId, turn, now: Date.now() });
        return (await save({ thread })) ? { thread, previous } : null;
      },
    });
    if (saved === null) {
      return false;
    }
    void closeVoiceThread({ workspaceId, thread: saved.previous, nextId: saved.thread.id });
    if (foldableTurnsOf({ thread: saved.thread }).length > 0) {
      void foldVoiceThread({ workspaceId, threadId: saved.thread.id });
    }
    return true;
  };

  const startVoiceTopic = async ({ workspaceId }: VoiceThreadTargetParams): Promise<boolean> => {
    const started = await serial({
      work: async () => {
        const previous = get().voiceThread;
        const thread = freshThread({ workspaceId, now: Date.now() });
        return (await save({ thread })) ? { thread, previous } : null;
      },
    });
    if (started === null) {
      return false;
    }
    void closeVoiceThread({ workspaceId, thread: started.previous, nextId: started.thread.id });
    return true;
  };

  const noteVoicePick = ({ workspaceId, turnId, picked }: NoteVoicePickParams): Promise<boolean> =>
    serial({
      work: async () => {
        const thread = get().voiceThread;
        const turn = thread?.turns.find((candidate) => candidate.id === turnId);
        if (
          thread === null ||
          thread.workspaceId !== workspaceId ||
          turn?.asked === undefined ||
          turn.asked.picked !== null
        ) {
          return false;
        }
        const asked = { ...turn.asked, picked };
        return save({
          thread: {
            ...thread,
            turns: thread.turns.map((candidate) =>
              candidate.id === turnId ? { ...candidate, asked } : candidate,
            ),
          },
        });
      },
    });

  return { loadVoiceThread, recordVoiceTurn, startVoiceTopic, foldVoiceThread, noteVoicePick };
};
