import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly language: string;
};

export const voiceReplyRemove = ({ language }: Params): Promise<unknown> =>
  invokeCommand<unknown>('voice_reply_model_remove', { language });
