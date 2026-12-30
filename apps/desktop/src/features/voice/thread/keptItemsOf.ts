import type { VoiceTurnItem } from '@goodboy/types';
import type { VoiceHistoryStepEntry } from '../../../store/slices/voice/state';
import { stepsEndOf } from '../loop/stepsEndOf';
import { hasConsentRead } from '../privateReads/hasConsentRead';
import { notKeptLineOf } from '../privateReads/notKeptLineOf';
import type { PrivateReadId } from '../privateReads/privateReadTypes';

type Params = {
  readonly items: ReadonlyArray<VoiceTurnItem>;
  readonly steps: ReadonlyArray<VoiceHistoryStepEntry>;
  readonly reads: ReadonlyArray<PrivateReadId>;
};

export const keptItemsOf = ({ items, steps, reads }: Params): ReadonlyArray<VoiceTurnItem> => {
  const line = notKeptLineOf({ reads });
  const isEndRetold = hasConsentRead({ reads }) && steps.length > 0;
  return items
    .filter((item) => item.kind !== 'reportOffer')
    .map((item): VoiceTurnItem => {
      if (item.kind === 'answer') {
        return { ...item, markdown: line, refs: [] };
      }
      if (item.kind === 'choice') {
        return { ...item, question: line, options: [] };
      }
      if (item.kind === 'end' && isEndRetold && item.isStopped !== true) {
        return { ...item, text: stepsEndOf({ steps }) };
      }
      return item;
    });
};
