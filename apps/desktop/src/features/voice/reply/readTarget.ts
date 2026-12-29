import type { AppStore } from '../../../store/store';
import { isVoiceReadyIn } from './isVoiceReadyIn';
import type { ReplyTarget } from './replyTargetOf';
import { speakReply } from './speakReply';
import { spokenReplyOf } from './spokenReplyOf';

type Params = {
  readonly target: ReplyTarget;
  readonly getState: () => AppStore;
};

export const readTarget = async ({ target, getState }: Params): Promise<void> => {
  const { key, language, isAsk } = target;
  const text = spokenReplyOf({ markdown: target.markdown, isWhole: target.isWhole === true });
  if (text === null || language === null || !isVoiceReadyIn({ state: getState(), language })) {
    return;
  }
  await speakReply({ key, text, language, isAsk, getState });
};
