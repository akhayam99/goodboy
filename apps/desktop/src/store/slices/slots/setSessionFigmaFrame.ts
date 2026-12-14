import type { SessionId } from '@goodboy/types';
import { writeContextSlotQuietly } from '@goodboy/db/write-context-slot-quietly';
import { tauriDatabase } from '../../../shared/lib/db';
import { FIGMA_FRAME_SLOT_KEY } from '../../../features/session/figmaLink/figmaFrameSlotKey';
import { dropFigmaFrameFiles } from '../figma-reads/dropFigmaFrameFiles';
import { mergeSlots, type GetFn, type SetFn } from './types';

type SetParams = {
  readonly sessionId: SessionId;
  readonly url: string | null;
};

type Props = {
  readonly set: SetFn;
  readonly get: GetFn;
};

export const setSessionFigmaFrame = ({ set, get }: Props) => {
  return async ({ sessionId, url }: SetParams): Promise<void> => {
    await writeContextSlotQuietly({
      db: tauriDatabase,
      sessionId,
      key: FIGMA_FRAME_SLOT_KEY,
      value: url,
    });
    if (get().figmaReads[sessionId]?.url !== url) {
      get().clearFigmaRead({ sessionId });
    }
    set((state) => {
      const existing = state.sessionSlots[sessionId] ?? [];
      const next =
        url === null
          ? existing.filter((slot) => slot.key !== FIGMA_FRAME_SLOT_KEY)
          : mergeSlots(existing, { key: FIGMA_FRAME_SLOT_KEY, value: url, enabled: true });
      return { sessionSlots: { ...state.sessionSlots, [sessionId]: next } };
    });
    await dropFigmaFrameFiles({ get, sessionId, keepUrl: url });
  };
};
