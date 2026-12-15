import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { StartedCapture, VoiceLanguage } from '../voiceTypes';

type Params = {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
};

export const voiceCaptureStart = ({ windowLabel, language }: Params): Promise<StartedCapture> =>
  invokeCommand<StartedCapture>('voice_capture_start', { windowLabel, language });
