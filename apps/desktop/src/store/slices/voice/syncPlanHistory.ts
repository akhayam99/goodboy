import { historyEntryOf } from '../../../features/voice/historyEntryOf';
import type { VoiceTurnEntry } from './state';
import type { GetFn, SetFn } from './types';
import { writeTurn } from './writeTurn';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planId: string;
  readonly meta?: Pick<VoiceTurnEntry, 'threadId' | 'workspaceId' | 'place' | 'origin'>;
};

export const syncPlanHistory = async ({ set, get, planId, meta }: Params): Promise<boolean> => {
  const plan = get().voicePlan;
  if (plan === null || plan.id !== planId) {
    return false;
  }
  const previous = get().voiceTurns[planId];
  const loop = get().voiceLoop;
  const entry = historyEntryOf({
    plan,
    createdAt: previous?.createdAt ?? new Date().toISOString(),
    previous,
    ...(meta === undefined ? {} : { meta }),
  });
  const live = loop !== null && loop.id === planId ? loop : null;
  return writeTurn({
    set,
    get,
    entry:
      live === null
        ? entry
        : { ...entry, items: live.items, isTainted: entry.isTainted || live.isTainted },
  });
};
