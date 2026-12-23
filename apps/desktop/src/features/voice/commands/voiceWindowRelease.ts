import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly windowLabel: string;
};

export const voiceWindowRelease = ({ windowLabel }: Params): Promise<void> =>
  invokeCommand<void>('voice_window_release', { windowLabel });
