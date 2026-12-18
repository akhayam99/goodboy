import { deleteVoiceTurnsOfWorkspace } from '@goodboy/db/voice-turns';
import { turnsStateOf } from '../../../features/voice/turnsStateOf';
import { tauriDatabase } from '../../../shared/lib/db';
import { NOTHING_CHANGED } from '../notifications/errorRecovery';
import type { ClearVoiceTurnsParams, GetFn, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const clearVoiceTurns =
  ({ set, get }: Deps) =>
  async ({ workspaceId }: ClearVoiceTurnsParams): Promise<boolean> => {
    try {
      await deleteVoiceTurnsOfWorkspace({ db: tauriDatabase, workspaceId });
    } catch (error: unknown) {
      void get().reportError({
        title: "Couldn't clear the conversation",
        error,
        recovery: NOTHING_CHANGED,
        coalesceKey: `voice-turns-clear:${workspaceId}`,
      });
      return false;
    }
    set((state) => {
      const kept = state.voiceTurnIds.flatMap((id) => {
        const entry = state.voiceTurns[id];
        if (entry === undefined) {
          return [];
        }
        const isCleared = entry.workspaceId === workspaceId && entry.status !== 'running';
        return isCleared ? [] : [entry];
      });
      const floatId = state.voiceFloatId;
      const isFloatKept = floatId !== null && kept.some((entry) => entry.id === floatId);
      return {
        ...turnsStateOf({ entries: kept }),
        voiceFloatId: isFloatKept ? floatId : null,
      };
    });
    return true;
  };
