import {
  listVoiceWatches,
  listWaitingVoiceWatches,
  moveVoiceWatch,
  saveVoiceWatch,
} from '@goodboy/db/voice-watches';
import type { VoiceWatchRecord, VoiceWatchState, WorkspaceId } from '@goodboy/types';
import { WATCH_OPEN_LIMIT } from '../../../features/voice/watch/watchLimits';
import { tauriDatabase } from '../../../shared/lib/db';
import { NOTHING_CHANGED, READ_FAILED } from '../notifications/errorRecovery';
import { turnEntryOf } from '../../../features/voice/turnEntryOf';
import type { GetFn, SetFn } from './types';
import { writeTurn } from './writeTurn';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

type LoadParams = {
  readonly workspaceId: WorkspaceId | null;
};

type OpenParams = {
  readonly record: VoiceWatchRecord;
};

type MoveParams = {
  readonly id: string;
  readonly from: VoiceWatchState;
  readonly to: VoiceWatchState;
};

type WatchTurnParams = {
  readonly watch: VoiceWatchRecord;
  readonly line: string;
  readonly isTold?: boolean;
};

export type OpenWatchResult =
  { readonly isOk: true } | { readonly isOk: false; readonly reason: string };

const LIMIT_REASON = `You already have ${WATCH_OPEN_LIMIT} watches open. Stop one first.`;
const NOT_STARTED = "I couldn't start what comes next.";
const NOT_SAVED = "Couldn't save the watch. Nothing changed.";

export const createWatchActions = ({ set, get }: Deps) => ({
  writeWatchTurn: ({ watch, line, isTold = false }: WatchTurnParams): Promise<boolean> =>
    writeTurn({
      set,
      get,
      entry: turnEntryOf({
        id: crypto.randomUUID(),
        said: line,
        source: 'typed',
        outcome: isTold ? line : NOT_STARTED,
        status: isTold ? 'done' : 'failed',
        steps: [],
        createdAt: new Date().toISOString(),
        workspaceId: watch.workspaceId,
        origin: 'watch',
        place: { label: '', refs: [watch.condition.ref] },
      }),
    }),
  loadVoiceWatches: async ({ workspaceId }: LoadParams): Promise<boolean> => {
    try {
      const own =
        workspaceId === null ? [] : await listVoiceWatches({ db: tauriDatabase, workspaceId });
      const waiting = await listWaitingVoiceWatches({ db: tauriDatabase });
      const away = waiting.filter((watch) => watch.workspaceId !== workspaceId);
      set((state) => {
        const kept = Object.values(state.voiceWatches).filter(
          (watch) => watch.workspaceId !== workspaceId && watch.state !== 'waiting',
        );
        const next: Record<string, VoiceWatchRecord> = {};
        for (const watch of [...kept, ...away, ...own]) {
          next[watch.id] = watch;
        }
        const isSame = JSON.stringify(next) === JSON.stringify(state.voiceWatches);
        if (isSame && state.hasVoiceWatchesLoaded) {
          return state;
        }
        return {
          voiceWatches: isSame ? state.voiceWatches : next,
          hasVoiceWatchesLoaded: true,
        };
      });
      return true;
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't read the watches",
        error,
        recovery: READ_FAILED,
        coalesceKey: 'voice-watches-read',
      });
      return false;
    }
  },
  openVoiceWatch: async ({ record }: OpenParams): Promise<OpenWatchResult> => {
    try {
      const stored = await listVoiceWatches({
        db: tauriDatabase,
        workspaceId: record.workspaceId,
      });
      const openCount = stored.filter((watch) => watch.state === 'waiting').length;
      if (openCount >= WATCH_OPEN_LIMIT) {
        return { isOk: false, reason: LIMIT_REASON };
      }
      await saveVoiceWatch({ db: tauriDatabase, record });
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't save the watch",
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-watches-write',
      });
      return { isOk: false, reason: NOT_SAVED };
    }
    set((state) => ({ voiceWatches: { ...state.voiceWatches, [record.id]: record } }));
    return { isOk: true };
  },
  moveVoiceWatchState: async ({ id, from, to }: MoveParams): Promise<boolean> => {
    let isMoved = false;
    try {
      isMoved = await moveVoiceWatch({ db: tauriDatabase, id, from, to });
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't update the watch",
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: 'voice-watches-write',
      });
      return false;
    }
    set((state) => {
      const known = state.voiceWatches[id];
      if (!isMoved || known === undefined) {
        return {};
      }
      return { voiceWatches: { ...state.voiceWatches, [id]: { ...known, state: to } } };
    });
    return isMoved;
  },
});
