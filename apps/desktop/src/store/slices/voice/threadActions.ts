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
  LoadVoiceThreadParams,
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

type Rows = ReadonlyArray<VoiceThreadRecord>;

type WorkParams<T> = {
  readonly work: () => Promise<T>;
};

type RowsParams = {
  readonly rows: Rows;
};

type ReadParams<T> = VoiceThreadTargetParams & {
  readonly work: (params: RowsParams) => Promise<T>;
  readonly missed: T;
};

type SaveParams = {
  readonly thread: VoiceThreadRecord;
  readonly isFront: boolean;
};

type RowParams = {
  readonly rows: Rows;
  readonly threadId: string;
};

type TargetParams = VoiceThreadTargetParams & {
  readonly rows: Rows;
  readonly threadId: string | null;
};

type FoldParams = VoiceThreadTargetParams & {
  readonly threadId: string;
};

type CutParams = FoldParams & {
  readonly summary: string;
  readonly folded: ReadonlySet<string>;
  readonly isFront: boolean;
};

type CloseParams = VoiceThreadTargetParams & {
  readonly thread: VoiceThreadRecord | null;
  readonly nextId: string;
};

type CompleteParams = VoiceThreadTargetParams & {
  readonly shouldStop: () => boolean;
};

type ErrorParams = {
  readonly error: unknown;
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

  const warnSave = ({ error }: ErrorParams): void => {
    void get().reportError({
      title: "Couldn't save the voice conversation",
      error,
      recovery: NOTHING_CHANGED,
      coalesceKey: 'voice-thread',
    });
  };

  const save = async ({ thread, isFront }: SaveParams): Promise<boolean> => {
    try {
      await saveVoiceThread({ db: tauriDatabase, record: thread });
    } catch (error: unknown) {
      warnSave({ error });
      return false;
    }
    const front = get().voiceThread;
    const voiceTopics = topicsWith({ topics: get().voiceTopics, thread });
    if (isFront) {
      set({ voiceThread: thread, voiceTopics });
      return true;
    }
    if (front !== null && front.workspaceId === thread.workspaceId) {
      set({ voiceTopics });
    }
    return true;
  };

  const withRows = <T>({ workspaceId, work, missed }: ReadParams<T>): Promise<T> =>
    serial({
      work: async () => {
        let rows: Rows;
        try {
          rows = await listVoiceThreads({ db: tauriDatabase, workspaceId });
        } catch (error: unknown) {
          warnSave({ error });
          return missed;
        }
        return work({ rows });
      },
    });

  const rowOf = ({ rows, threadId }: RowParams): VoiceThreadRecord | null => {
    const front = get().voiceThread;
    return (
      rows.find((row) => row.id === threadId) ??
      (front !== null && front.id === threadId ? front : null)
    );
  };

  const targetOf = ({ rows, threadId, workspaceId }: TargetParams): VoiceThreadRecord | null => {
    if (threadId !== null) {
      return rowOf({ rows, threadId });
    }
    const front = get().voiceThread;
    return rows[0] ?? (front !== null && front.workspaceId === workspaceId ? front : null);
  };

  const cut = ({ workspaceId, threadId, summary, folded, isFront }: CutParams): Promise<boolean> =>
    withRows({
      workspaceId,
      missed: false,
      work: async ({ rows }) => {
        const current = rowOf({ rows, threadId });
        if (current === null || (isFront && get().voiceThread?.id !== threadId)) {
          return false;
        }
        const turns = current.turns.filter((turn) => !folded.has(turn.id));
        return save({ thread: { ...current, summary, turns }, isFront });
      },
    });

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
    if (thread === null || thread.id === nextId || thread.workspaceId !== workspaceId) {
      return false;
    }
    const threadId = thread.id;
    const claim = latest.claim({ key: `${CLOSE_KEY}:${threadId}` });
    if (
      !(await untilVoiceIdle({
        isBusy: () => isVoiceBusy({ get }),
        isCurrent: () => claim.isCurrent(),
      }))
    ) {
      return false;
    }
    const row = await withRows({
      workspaceId,
      missed: null,
      work: async ({ rows }) => rows.find((candidate) => candidate.id === threadId) ?? thread,
    });
    if (row === null || row.turns.length === 0) {
      return false;
    }
    const summary = await foldVoiceSummary({
      summary: row.summary,
      turns: row.turns,
      complete: completeFor({ workspaceId, shouldStop: () => !claim.isCurrent() }),
    }).catch((error: unknown) => warnFold({ workspaceId, threadId, error }));
    if (summary === null || !claim.isCurrent()) {
      return false;
    }
    const folded = new Set(row.turns.map((turn) => turn.id));
    const isCut = await cut({ workspaceId, threadId, summary, folded, isFront: false });
    if (isCut) {
      warned.delete(threadId);
    }
    return isCut;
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
    return cut({ workspaceId, threadId, summary, folded, isFront: true });
  };

  const loadVoiceThread = async ({
    workspaceId,
    isFresh = false,
  }: LoadVoiceThreadParams): Promise<boolean> => {
    const claim = latest.claim({ key: LOAD_KEY });
    return serial({
      work: async () => {
        if (!isFresh && get().voiceThread?.workspaceId === workspaceId) {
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
    threadId = null,
    turn,
  }: RecordVoiceTurnParams): Promise<boolean> => {
    const saved = await withRows({
      workspaceId,
      missed: null,
      work: async ({ rows }) => {
        const base = targetOf({ rows, threadId, workspaceId });
        const front = get().voiceThread;
        const isFront =
          front === null ||
          (front.workspaceId === workspaceId && (base === null || base.id === front.id));
        const thread = nextThread({ thread: base, workspaceId, turn, now: Date.now(), isFront });
        return (await save({ thread, isFront })) ? { thread, isFront } : null;
      },
    });
    if (saved === null) {
      return false;
    }
    if (saved.isFront && foldableTurnsOf({ thread: saved.thread }).length > 0) {
      void foldVoiceThread({ workspaceId, threadId: saved.thread.id });
    }
    return true;
  };

  const startVoiceTopic = async ({ workspaceId }: VoiceThreadTargetParams): Promise<boolean> => {
    const started = await serial({
      work: async () => {
        const previous = get().voiceThread;
        const thread = freshThread({ workspaceId, now: Date.now() });
        return (await save({ thread, isFront: true })) ? { thread, previous } : null;
      },
    });
    if (started === null) {
      return false;
    }
    void closeVoiceThread({ workspaceId, thread: started.previous, nextId: started.thread.id });
    return true;
  };

  const noteVoicePick = ({ workspaceId, turnId, picked }: NoteVoicePickParams): Promise<boolean> =>
    withRows({
      workspaceId,
      missed: false,
      work: async ({ rows }) => {
        const front = get().voiceThread;
        const known = front !== null && front.workspaceId === workspaceId ? [...rows, front] : rows;
        const thread = known.find((row) => row.turns.some((turn) => turn.id === turnId));
        const turn = thread?.turns.find((candidate) => candidate.id === turnId);
        if (thread === undefined || turn?.asked === undefined || turn.asked.picked !== null) {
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
          isFront: front !== null && front.id === thread.id,
        });
      },
    });

  return { loadVoiceThread, recordVoiceTurn, startVoiceTopic, foldVoiceThread, noteVoicePick };
};
