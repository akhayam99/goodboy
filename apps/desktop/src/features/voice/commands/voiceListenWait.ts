import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly windowLabel: string;
  readonly listenId: string;
  readonly isWaiting: boolean;
};

export const voiceListenWait = ({ windowLabel, listenId, isWaiting }: Params): Promise<void> =>
  invokeCommand<void>('voice_listen_wait', { windowLabel, listenId, isWaiting });
