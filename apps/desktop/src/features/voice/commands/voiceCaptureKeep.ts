import { invokeCommand } from '../../../shared/lib/invokeCommand';

type Params = {
  readonly captureId: string;
  readonly awaited: ReadonlyArray<string>;
};

export const voiceCaptureKeep = ({ captureId, awaited }: Params): Promise<void> =>
  invokeCommand<void>('voice_capture_keep', { captureId, awaited });
