import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly windowLabel: string;
  readonly listenId: string;
};

export const voiceListenResume = ({ windowLabel, listenId }: Params): Promise<void> =>
  invokeCommand<void>('voice_listen_resume', { windowLabel, listenId });
