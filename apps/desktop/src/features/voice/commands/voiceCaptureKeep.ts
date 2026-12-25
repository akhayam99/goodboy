import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly captureId: string;
};

export const voiceCaptureKeep = ({ captureId }: Params): Promise<void> =>
  invokeCommand<void>('voice_capture_keep', { captureId });
