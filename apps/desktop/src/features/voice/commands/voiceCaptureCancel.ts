import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly captureId: string;
};

export const voiceCaptureCancel = ({ captureId }: Params): Promise<void> =>
  invokeCommand<void>('voice_capture_cancel', { captureId });
