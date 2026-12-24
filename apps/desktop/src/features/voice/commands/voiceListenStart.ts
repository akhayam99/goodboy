import { invokeCommand } from '../../../shared/lib/invokeCommand';
import type { StartedListening, VoiceLanguage, VoiceLanguageHints } from '../voiceTypes';

type Params = VoiceLanguageHints & {
  readonly windowLabel: string;
  readonly language: VoiceLanguage;
  readonly vocabulary: ReadonlyArray<string>;
};

export const voiceListenStart = async ({
  windowLabel,
  language,
  vocabulary,
  offered,
  settled,
}: Params): Promise<StartedListening> => {
  const { commandWordsOf } = await import('../../commands/commandWordsOf');
  return invokeCommand<StartedListening>('voice_listen_start', {
    windowLabel,
    language,
    vocabulary: { names: vocabulary, words: commandWordsOf({ languages: offered }) },
    offered,
    settled,
  });
};
