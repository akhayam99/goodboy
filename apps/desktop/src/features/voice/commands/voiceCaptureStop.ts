import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly captureId: string;
};

export const voiceCaptureStop = ({ captureId }: Params): Promise<void> =>
  invokeCommand<void>('voice_capture_stop', { captureId });
