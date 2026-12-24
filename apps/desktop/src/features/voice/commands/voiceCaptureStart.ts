import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { commandWordsSlot } from '../commandWordsSlot';
import { warmCommandWords } from '../warmCommandWords';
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
}: Params): Promise<StartedCapture> => {
  void warmCommandWords();
  return invokeCommand<StartedCapture>('voice_capture_start', {
    windowLabel,
    language,
    vocabulary: {
      names: vocabulary,
      words: commandWordsSlot.words?.({ languages: offered }) ?? {},
    },
    offered,
    settled,
  });
};
