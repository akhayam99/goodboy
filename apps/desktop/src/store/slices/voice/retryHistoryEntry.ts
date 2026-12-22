import { canRepeatTurnOf } from '../../../features/voice/canRepeatTurnOf';
import type { GetFn, HistoryEntryActionParams } from './types';

type Deps = {
  readonly get: GetFn;
};

export const retryHistoryEntry =
  ({ get }: Deps) =>
  async ({ entryId, ports }: HistoryEntryActionParams): Promise<void> => {
    const entry = get().voiceTurns[entryId];
    if (entry === undefined || entry.status === 'done' || entry.status === 'undone') {
      return;
    }
    const plan = get().voicePlan;
    const failed =
      plan?.id === entryId ? plan.steps.find((step) => step.status === 'failed') : undefined;
    if (plan !== null && failed !== undefined && plan.status === 'failed') {
      await get().retryStep({ planId: plan.id, stepIndex: failed.index });
      return;
    }
    if (!canRepeatTurnOf({ entry })) {
      return;
    }
    await get().submitUtterance({
      text: entry.said,
      language: entry.languages[0] ?? null,
      source: entry.source,
      ports,
    });
  };
