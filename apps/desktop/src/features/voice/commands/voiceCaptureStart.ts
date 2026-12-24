import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { StartedCapture, VoiceLanguage, VoiceLanguageHints } from '../voiceTypes';

type Params = VoiceLanguageHints & {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly vocabulary: ReadonlyArray<string>;
};

export const voiceCaptureStart = async ({
  windowLabel,
  language,
  vocabulary,
  offered,
  settled,
}: Params): Promise<StartedCapture> => {
  const { commandWordsOf } = await import('../../commands/commandWordsOf');
  return invokeCommand<StartedCapture>('voice_capture_start', {
    windowLabel,
    language,
    vocabulary: { names: vocabulary, words: commandWordsOf({ languages: offered }) },
    offered,
    settled,
  });
};
