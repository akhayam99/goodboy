import type { AppStore } from '../../../store/store';
import { isReplyVoiceOn } from './isReplyVoiceOn';
import { replyTargetOf } from './replyTargetOf';
import type { ReplyNote } from './replyTypes';

type Params = {
  readonly state: AppStore;
};

export const replyNoteOf = ({ state }: Params): ReplyNote | null => {
  const told = state.voiceReplyNote;
  if (told === null || !isReplyVoiceOn({ state })) {
    return null;
  }
  return replyTargetOf({ state })?.key === told.key ? told.note : null;
};
