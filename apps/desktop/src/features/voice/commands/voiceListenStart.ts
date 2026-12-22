import { invokeCommand } from '../../../shared/lib/invokeCommand';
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
}: Params): Promise<StartedListening> =>
  invokeCommand<StartedListening>('voice_listen_start', {
    windowLabel,
    language,
    vocabulary,
    offered,
    settled,
  });
