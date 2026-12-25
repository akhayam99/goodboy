import type { AppStore } from '../../../store/store';
import { replyVoicesOfferedOf } from './replyVoicesOfferedOf';

type Params = {
  readonly state: Pick<AppStore, 'voiceReplyVoices' | 'voiceLanguage'>;
};

export const hasReplyVoiceOf = ({ state }: Params): boolean =>
  replyVoicesOfferedOf({ voices: state.voiceReplyVoices, spoken: state.voiceLanguage.spoken })
    .length > 0;
