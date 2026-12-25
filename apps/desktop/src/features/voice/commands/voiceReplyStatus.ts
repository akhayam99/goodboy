import { invokeCommand } from '../../../shared/lib/invokeCommand';

export const voiceReplyStatus = (): Promise<unknown> =>
  invokeCommand<unknown>('voice_reply_status');
