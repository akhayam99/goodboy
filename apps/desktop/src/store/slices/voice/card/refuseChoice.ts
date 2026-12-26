import { brandId, type WorkspaceId } from '@goodboy/types';
import { NONE_OF_THESE } from '../../../../features/voice/noneOfThese';
import { openChoiceOf } from '../../../../features/voice/openChoiceOf';
import { openChoiceTurnIdOf } from '../../../../features/voice/openChoiceTurnIdOf';
import { planHereOf } from '../../../../features/voice/planHereOf';
import type { GetFn, SetFn } from '../types';
import { writeTurn } from '../writeTurn';

type Deps = {
  readonly set: SetFn;
  readonly get: GetFn;
};

const NONE_PICKED = -1;

export const refuseChoice =
  ({ set, get }: Deps) =>
  async (): Promise<boolean> => {
    const plan = planHereOf({ state: get() });
    if (plan?.steps.some((step) => step.pending?.kind === 'clarify') === true) {
      const { workspaceId } = get().voiceTurns[plan.id] ?? { workspaceId: null };
      await get().cancelPlan({ planId: plan.id });
      if (workspaceId !== null) {
        await get().noteVoicePick({
          workspaceId: brandId<WorkspaceId>({ value: workspaceId }),
          turnId: plan.id,
          picked: NONE_OF_THESE,
        });
      }
      return true;
    }
    const turnId = openChoiceTurnIdOf({ state: get() });
    const entry = turnId === null ? undefined : get().voiceTurns[turnId];
    const open = entry === undefined ? null : openChoiceOf({ items: entry.items });
    if (entry === undefined || open === null) {
      return false;
    }
    const items = entry.items.map((item, index) =>
      index === open.at && item.kind === 'choice' ? { ...item, picked: NONE_PICKED } : item,
    );
    const isSaved = await writeTurn({ set, get, entry: { ...entry, items } });
    if (isSaved && entry.workspaceId !== null) {
      await get().noteVoicePick({
        workspaceId: brandId<WorkspaceId>({ value: entry.workspaceId }),
        turnId: entry.id,
        picked: NONE_OF_THESE,
      });
    }
    return isSaved;
  };
