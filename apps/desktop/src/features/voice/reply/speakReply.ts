import { formatError } from '@goodboy/ui';
import type { AppStore } from '../../../store/store';
import { voiceReplySpeak } from '../commands/voiceReplySpeak';
import { syncMicPause } from '../listening/syncMicPause';
import { windowLabelOf } from '../windowLabelOf';
import { endReply } from './endReply';

type Params = {
  readonly key: string;
  readonly text: string;
  readonly language: string;
  readonly isAsk: boolean;
  readonly getState: () => AppStore;
};

export const speakReply = async ({
  key,
  text,
  language,
  isAsk,
  getState,
}: Params): Promise<void> => {
  const replyId = crypto.randomUUID();
  getState().voiceReplyBegin({ replyId, key });
  await syncMicPause({ getState });
  if (getState().voiceReplySpeaking?.replyId !== replyId) {
    return;
  }
  try {
    await voiceReplySpeak({ windowLabel: windowLabelOf(), replyId, language, text, isAsk });
  } catch (error: unknown) {
    console.warn(`reply voice failed: ${formatError(error)}`);
    endReply({ replyId, isFailed: true, getState });
  }
};
