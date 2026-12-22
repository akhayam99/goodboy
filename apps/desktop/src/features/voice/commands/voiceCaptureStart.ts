import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { StartedCapture, VoiceLanguage, VoiceLanguageHints } from '../voiceTypes';

type Params = VoiceLanguageHints & {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly vocabulary: ReadonlyArray<string>;
};

export const voiceCaptureStart = ({
  windowLabel,
  language,
  vocabulary,
  offered,
  settled,
}: Params): Promise<StartedCapture> =>
  invokeCommand<StartedCapture>('voice_capture_start', {
    windowLabel,
    language,
    vocabulary,
    offered,
    settled,
  });
