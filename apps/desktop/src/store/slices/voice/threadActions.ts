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

type BaseParams = {
  readonly base: VoiceThreadRecord | null;
};

type Held = {
  thread: VoiceThreadRecord | null;
};

type WriteParams = {
  readonly threadId: string;
  readonly change: (params: BaseParams) => VoiceThreadRecord | null;
  readonly willFront?: boolean;
};

type ThreadParams = {
  readonly threadId: string;
};

type FoldParams = VoiceThreadTargetParams & {
  readonly threadId: string;
};

type CutParams = ThreadParams & {
  readonly from: string;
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

  const opened = new Map<string, VoiceThreadRecord>();

  const isFrontOf = ({ threadId }: ThreadParams): boolean => {
    const front = get().voiceThread;
    return front === null || front.id === threadId;
  };

  const heldOf = ({ threadId }: ThreadParams): VoiceThreadRecord | null => {
    const front = get().voiceThread;
    if (front !== null && front.id === threadId) {
      return front;
    }
    return [...opened.values()].find((thread) => thread.id === threadId) ?? null;
  };

  const write = ({
    threadId,
    change,
    willFront = false,
  }: WriteParams): Promise<VoiceThreadRecord | null> =>
    serial({
      work: async () => {
        let saved: VoiceThreadRecord | null;
        try {
          saved = await saveVoiceThread({
            db: tauriDatabase,
            id: threadId,
            change: ({ stored }) => change({ base: stored ?? heldOf({ threadId }) }),
          });
        } catch (error: unknown) {
          warnSave({ error });
          return null;
        }
        if (saved === null) {
          return null;
        }
        if (opened.get(saved.workspaceId)?.id === saved.id) {
          opened.delete(saved.workspaceId);
        }
        const front = get().voiceThread;
        const voiceTopics = topicsWith({ topics: get().voiceTopics, thread: saved });
        if (willFront || isFrontOf({ threadId })) {
          set({ voiceThread: saved, voiceTopics });
          return saved;
        }
        if (front !== null && front.workspaceId === saved.workspaceId) {
          set({ voiceTopics });
        }
        return saved;
      },
    });

  const rowsOf = async ({ workspaceId }: VoiceThreadTargetParams): Promise<Rows | null> => {
    try {
      return await listVoiceThreads({ db: tauriDatabase, workspaceId });
    } catch (error: unknown) {
      warnSave({ error });
      return null;
    }
  };

  const cut = async ({ threadId, from, summary, folded, isFront }: CutParams): Promise<boolean> => {
    const saved = await write({
      threadId,
      change: ({ base }) => {
        const isHeld =
          base !== null &&
          base.summary === from &&
          [...folded].every((id) => base.turns.some((turn) => turn.id === id));
        if (base === null || !isHeld || (isFront && get().voiceThread?.id !== threadId)) {
          return null;
        }
        return { ...base, summary, turns: base.turns.filter((turn) => !folded.has(turn.id)) };
      },
    });
    return saved !== null;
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
    const rows = await rowsOf({ workspaceId });
    const row =
      rows === null ? null : (rows.find((candidate) => candidate.id === threadId) ?? thread);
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
    const isCut = await cut({ threadId, from: row.summary, summary, folded, isFront: false });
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
    return cut({ threadId, from: thread.summary, summary, folded, isFront: true });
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

  const ensureVoiceTopic = ({ workspaceId }: VoiceThreadTargetParams): string => {
    const front = get().voiceThread;
    if (front !== null && front.workspaceId === workspaceId) {
      return front.id;
    }
    const thread = opened.get(workspaceId) ?? freshThread({ workspaceId, now: Date.now() });
    opened.set(workspaceId, thread);
    return thread.id;
  };

  const recordVoiceTurn = async ({
    workspaceId,
    threadId,
    turn,
  }: RecordVoiceTurnParams): Promise<boolean> => {
    const saved = await write({
      threadId,
      change: ({ base }) =>
        nextThread({
          thread: base,
          threadId,
          workspaceId: base?.workspaceId ?? workspaceId,
          turn,
          now: Date.now(),
          isFront: isFrontOf({ threadId }),
        }),
    });
    if (saved === null) {
      return false;
    }
    if (get().voiceThread?.id === saved.id && foldableTurnsOf({ thread: saved }).length > 0) {
      void foldVoiceThread({ workspaceId, threadId: saved.id });
    }
    return true;
  };

  const startVoiceTopic = async ({ workspaceId }: VoiceThreadTargetParams): Promise<boolean> => {
    const thread = freshThread({ workspaceId, now: Date.now() });
    const before: Held = { thread: null };
    const saved = await write({
      threadId: thread.id,
      willFront: true,
      change: () => {
        before.thread = get().voiceThread;
        return thread;
      },
    });
    if (saved === null) {
      return false;
    }
    set({ voiceAskedAbout: null });
    void closeVoiceThread({ workspaceId, thread: before.thread, nextId: saved.id });
    return true;
  };

  const noteVoicePick = async ({
    workspaceId,
    turnId,
    picked,
  }: NoteVoicePickParams): Promise<boolean> => {
    const rows = await rowsOf({ workspaceId });
    const front = get().voiceThread;
    const known = [...(rows ?? []), ...(front === null ? [] : [front])];
    const threadId = known.find((row) => row.turns.some((turn) => turn.id === turnId))?.id;
    if (rows === null || threadId === undefined) {
      return false;
    }
    const saved = await write({
      threadId,
      change: ({ base }) => {
        const turn = base?.turns.find((candidate) => candidate.id === turnId);
        if (base === null || turn?.asked === undefined || turn.asked.picked !== null) {
          return null;
        }
        const asked = { ...turn.asked, picked };
        return {
          ...base,
          turns: base.turns.map((candidate) =>
            candidate.id === turnId ? { ...candidate, asked } : candidate,
          ),
        };
      },
    });
    return saved !== null;
  };

  return {
    loadVoiceThread,
    ensureVoiceTopic,
    recordVoiceTurn,
    startVoiceTopic,
    foldVoiceThread,
    noteVoicePick,
  };
};
