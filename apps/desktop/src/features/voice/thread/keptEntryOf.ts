import type { VoiceTurnEntry } from '../../../store/slices/voice/state';
import { historyOutcomeOf } from '../historyOutcomeOf';
import { hasConsentRead } from '../privateReads/hasConsentRead';
import { privateReadsIn } from '../privateReads/privateReadsIn';
import { keptItemsOf } from './keptItemsOf';
import { keptStepsOf } from './keptStepsOf';

type Params = { readonly entry: VoiceTurnEntry };

export const keptEntryOf = ({ entry }: Params): VoiceTurnEntry => {
  const reads = privateReadsIn({ items: entry.items });
  if (reads.length === 0) {
    return entry;
  }
  const steps = keptStepsOf({ steps: entry.steps, reads });
  const isRetold = hasConsentRead({ reads })
    ? steps.length > 0
    : steps.some(({ status }) => status === 'failed');
  return {
    ...entry,
    steps,
    items: keptItemsOf({ items: entry.items, steps, reads }),
    outcome: isRetold ? historyOutcomeOf({ status: entry.status, steps }) : entry.outcome,
  };
};
