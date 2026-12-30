import type { HandleTable } from '@goodboy/core/voice';
import type { VoiceTurnItem } from '@goodboy/types';
import type { AppStore } from '../../../store/store';
import type { ResolvedValue } from '../../commands/resolvedArgs';
import { phraseReadsOf } from '../tools/look/untrusted/phraseReadsOf';
import { answerItemsOf } from './answerItemsOf';
import { FOUND_LINE } from './FOUND_LINE';

type Params = {
  readonly handles: HandleTable<ResolvedValue>;
  readonly state: AppStore;
  readonly lastLookAt: number | null;
};

export const foundItemsOf = ({
  handles,
  state,
  lastLookAt,
}: Params): ReadonlyArray<VoiceTurnItem> => {
  const { listed, naming } = phraseReadsOf({ handles });
  const targets = naming.size > 0 ? [...naming] : listed;
  const { items } = answerItemsOf({
    answer: { kind: 'say', text: FOUND_LINE, targets },
    handles,
    state,
    lastLookAt,
  });
  return items.filter((item) => item.kind === 'answer' && item.refs.length > 0);
};
