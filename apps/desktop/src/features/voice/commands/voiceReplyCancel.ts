import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly language: string;
};

export const voiceReplyCancel = ({ language }: Params): Promise<unknown> =>
  invokeCommand<unknown>('voice_reply_model_cancel', { language });
