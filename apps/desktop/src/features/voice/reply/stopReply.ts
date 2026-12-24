import { formatError } from '@goodboy/ui';
import type { AppStore } from '../../../store/store';
import { voiceReplyStop } from '../commands/voiceReplyStop';
import { windowLabelOf } from '../windowLabelOf';
import { endReply } from './endReply';

type Params = {
  readonly getState: () => AppStore;
};

export const stopReply = ({ getState }: Params): void => {
  const speaking = getState().voiceReplySpeaking;
  if (speaking === null) {
    return;
  }
  endReply({ replyId: speaking.replyId, isFailed: false, getState });
  void voiceReplyStop({ windowLabel: windowLabelOf() }).catch((error: unknown) =>
    console.warn(`reply voice stop failed: ${formatError(error)}`),
  );
};
