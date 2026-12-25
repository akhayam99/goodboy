import { formatError } from '@goodboy/ui';
import type { AppStore } from '../../../store/store';
import { voiceReplyStop } from '../commands/voiceReplyStop';
import { windowLabelOf } from '../windowLabelOf';
import { endReply } from './endReply';

type Params = {
  readonly getState: () => AppStore;
};

type Stopping = {
  replyId: string | null;
};

const stopping: Stopping = { replyId: null };

export const stopReply = ({ getState }: Params): void => {
  const speaking = getState().voiceReplySpeaking;
  if (speaking === null || stopping.replyId === speaking.replyId) {
    return;
  }
  stopping.replyId = speaking.replyId;
  void voiceReplyStop({ windowLabel: windowLabelOf() })
    .then(() => endReply({ replyId: speaking.replyId, isFailed: false, getState }))
    .catch((error: unknown) => console.warn(`reply voice stop failed: ${formatError(error)}`))
    .finally(() => {
      if (stopping.replyId === speaking.replyId) {
        stopping.replyId = null;
      }
    });
};
