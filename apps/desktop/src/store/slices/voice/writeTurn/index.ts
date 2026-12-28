import { saveVoiceTurn } from '@goodboy/db/voice-turns';
import { historyOutcomeOf } from '../../../../features/voice/historyOutcomeOf';
import { hasMailRead } from '../../../../features/voice/thread/hasMailRead';
import { keptItemsOf } from '../../../../features/voice/thread/keptItemsOf';
import { keptStepsOf } from '../../../../features/voice/thread/keptStepsOf';
import { tauriDatabase } from '../../../../shared/lib/db';
import { NOTHING_CHANGED } from '../../notifications/errorRecovery';
import type { VoiceTurnEntry } from '../state';
import { turnWrites } from './turnWrites';
import type { GetFn, SetFn } from '../types';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly entry: VoiceTurnEntry;
};

export const writeTurn = async ({ set, get, entry }: Params): Promise<boolean> => {
  const { steps, items, ...rest } = entry;
  const write = turnWrites.begin({ id: entry.id });
  const keptSteps = keptStepsOf({ steps, items });
  const isReasonHidden =
    hasMailRead({ items }) && keptSteps.some(({ status }) => status === 'failed');
  try {
    await saveVoiceTurn({
      db: tauriDatabase,
      record: {
        ...rest,
        outcome: isReasonHidden
          ? historyOutcomeOf({ status: entry.status, steps: keptSteps })
          : entry.outcome,
        items: keptItemsOf({ items }),
        steps: keptSteps.map((step) => ({
          index: step.index,
          commandId: step.commandId,
          text: step.text,
          status: step.status,
          reason: step.reason,
          touched: step.touched,
          inverse: step.inverse,
          ...(step.restoredText === undefined ? {} : { restoredText: step.restoredText }),
          ...(step.keptNoun === undefined ? {} : { keptNoun: step.keptNoun }),
          ...(step.askedText === undefined ? {} : { askedText: step.askedText }),
        })),
      },
    });
  } catch (error: unknown) {
    void get().reportError({
      title: "Couldn't save the voice command",
      error,
      recovery: NOTHING_CHANGED,
      coalesceKey: 'voice-history',
    });
    turnWrites.settle({ set, entry, write, isSaved: false });
    return false;
  }
  turnWrites.settle({ set, entry, write, isSaved: true });
  return true;
};
