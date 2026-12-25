import type { AppStore } from '../../../store/store';
import { syncMicPause } from '../listening/syncMicPause';

type Params = {
  readonly replyId: string;
  readonly isFailed: boolean;
  readonly getState: () => AppStore;
};

export const endReply = ({ replyId, isFailed, getState }: Params): void => {
  if (getState().voiceReplySpeaking?.replyId !== replyId) {
    return;
  }
  getState().voiceReplyEnd();
  void syncMicPause({ getState });
  if (isFailed) {
    void getState().loadReplyVoices();
  }
};
