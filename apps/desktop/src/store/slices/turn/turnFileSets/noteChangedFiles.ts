import { listContextSlotsForSession, upsertContextSlot } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import { worktreeChangedFiles } from '../../../../features/worktree/worktree';
import { tauriDatabase } from '../../../../shared/lib/db';
import type { SetFn } from '../types';

const FILES_TOUCHED_NUMSTAT_SLOT = 'files_touched_numstat';

type Params = {
  readonly set: SetFn;
  readonly sessionId: SessionId;
  readonly worktreePath: string;
  readonly baseBranch: string | null;
};

const latest = new Map<SessionId, symbol>();

export const noteChangedFiles = async ({
  set,
  sessionId,
  worktreePath,
  baseBranch,
}: Params): Promise<void> => {
  const reading = Symbol(sessionId);
  latest.set(sessionId, reading);
  try {
    const changed = await worktreeChangedFiles({ worktreePath, baseBranch });
    if (latest.get(sessionId) !== reading) {
      return;
    }
    await upsertContextSlot(
      tauriDatabase,
      sessionId,
      { key: FILES_TOUCHED_NUMSTAT_SLOT, value: changed.numstat, enabled: true },
      'summarizer',
    );
    const refreshedSlots = await listContextSlotsForSession(tauriDatabase, sessionId);
    set((state) => ({
      sessionSlots: { ...state.sessionSlots, [sessionId]: refreshedSlots },
    }));
  } catch (error) {
    console.error('files_touched_numstat slot write failed', error);
  }
};
