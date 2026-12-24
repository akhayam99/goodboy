import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly windowLabel: string;
};

export const voiceReplyStop = ({ windowLabel }: Params): Promise<void> =>
  invokeCommand<void>('voice_reply_stop', { windowLabel });
