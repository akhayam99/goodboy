import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { StartedCapture, VoiceLanguage } from '../voiceTypes';

type Params = {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly vocabulary: ReadonlyArray<string>;
};

export const voiceCaptureStart = ({
  windowLabel,
  language,
  vocabulary,
}: Params): Promise<StartedCapture> =>
  invokeCommand<StartedCapture>('voice_capture_start', { windowLabel, language, vocabulary });
