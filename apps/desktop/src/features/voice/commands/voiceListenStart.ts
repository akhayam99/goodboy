import { invokeCommand } from '../../../shared/lib/invokeCommand';
import { commandWordsSlot } from '../commandWordsSlot';
import { warmCommandWords } from '../warmCommandWords';
import type { StartedListening, VoiceLanguage, VoiceLanguageHints } from '../voiceTypes';

type Params = VoiceLanguageHints & {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly vocabulary: ReadonlyArray<string>;
};

export const voiceListenStart = ({
  windowLabel,
  language,
  vocabulary,
  offered,
  settled,
}: Params): Promise<StartedListening> => {
  void warmCommandWords();
  return invokeCommand<StartedListening>('voice_listen_start', {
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
