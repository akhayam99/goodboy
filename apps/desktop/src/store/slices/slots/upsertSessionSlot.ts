import type { ContextSlot, ContextSlotHistoryEntry, SessionId } from '@goodboy/types';
import {
  loadDecisionLedger,
  OUTSIDE_TEXT_SLOT,
  reconcileDecisionsText,
  type SlotKey,
} from '@goodboy/core/context';
import {
  countContextSlotHistoryForSession,
  listContextSlotHistory,
  upsertContextSlot,
} from '@goodboy/db';
import { tauriDatabase } from '../../../shared/lib/db';
import { rewriteOutsideGoal } from '../../runtime/outsideText/rewriteOutsideGoal';
import { writeOutsideGoal } from '../../runtime/outsideText/writeOutsideGoal';
import { mergeSlots, type GetFn, type SetFn } from './types';

export const upsertSessionSlot = (set: SetFn, get: GetFn) => {
  return async (sessionId: SessionId, key: SlotKey, value: string) => {
    const wasHistoryLoaded = get().slotHistory[sessionId]?.[key] !== undefined;
    if (key === 'decisions') {
      const ledger = await loadDecisionLedger({ db: tauriDatabase, sessionId });
      await get().applySessionDecisionOps({
        sessionId,
        ops: reconcileDecisionsText({ ledger, text: value }),
        actor: { author: 'user', agentId: null, turnOrdinal: null },
      });
    }
    const existing = get().sessionSlots[sessionId] ?? [];
    const prev = existing.find((s) => s.key === key);
    const next: ContextSlot = { key, value, enabled: prev?.enabled ?? true };
    const rewritten = key === 'goal' ? await rewriteOutsideGoal({ sessionId, goal: value }) : null;
    if (key !== 'decisions') {
      try {
        await upsertContextSlot(tauriDatabase, sessionId, next, 'user');
      } catch (error) {
        if (rewritten !== null) {
          await writeOutsideGoal({ sessionId, outside: rewritten.before });
        }
        throw error;
      }
    }
    const written: ReadonlyArray<ContextSlot> =
      rewritten === null
        ? [next]
        : [next, { key: OUTSIDE_TEXT_SLOT, value: JSON.stringify(rewritten.after), enabled: true }];
    const [counts, refreshedHistory] = await Promise.all([
      countContextSlotHistoryForSession(tauriDatabase, sessionId),
      wasHistoryLoaded
        ? listContextSlotHistory(tauriDatabase, sessionId, key)
        : Promise.resolve<ReadonlyArray<ContextSlotHistoryEntry> | null>(null),
    ]);
    set((state) => ({
      sessionSlots:
        key === 'decisions'
          ? state.sessionSlots
          : {
              ...state.sessionSlots,
              [sessionId]: written.reduce(mergeSlots, state.sessionSlots[sessionId] ?? []),
            },
      slotHistory:
        refreshedHistory === null
          ? state.slotHistory
          : {
              ...state.slotHistory,
              [sessionId]: {
                ...(state.slotHistory[sessionId] ?? {}),
                [key]: refreshedHistory,
              },
            },
      slotHistoryCounts: { ...state.slotHistoryCounts, [sessionId]: counts },
    }));
  };
};
