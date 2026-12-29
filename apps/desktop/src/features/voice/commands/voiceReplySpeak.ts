import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly windowLabel: string;
  readonly replyId: string;
  readonly language: string;
  readonly text: string;
  readonly isAsk: boolean;
};

export const voiceReplySpeak = ({
  windowLabel,
  replyId,
  language,
  text,
  isAsk,
}: Params): Promise<void> =>
  invokeCommand<void>('voice_reply_speak', { windowLabel, replyId, language, text, isAsk });
