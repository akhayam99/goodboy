import type { AppStore } from '../../../store/store';
import { endReply } from './endReply';
import type { ReplySpeech } from './replyTypes';

type Params = {
  readonly speech: ReplySpeech;
  readonly getState: () => AppStore;
};

export const hearReplyState = ({ speech, getState }: Params): void => {
  if (speech.state === 'loading' || speech.state === 'speaking') {
    return;
  }
  endReply({ replyId: speech.replyId, isFailed: speech.state === 'failed', getState });
};
