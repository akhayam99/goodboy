import { invokeCommand } from '../../../shared/lib/invokeCommand';

export const voiceReplyCancel = (): Promise<unknown> =>
  invokeCommand<unknown>('voice_reply_model_cancel');
