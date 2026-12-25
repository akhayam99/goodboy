import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_RETRY: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.retry',
  control: 'retry',
  args: {},
  phrases: {
    it: ['riprova', 'prova di nuovo', 'ripeti', 'fallo ancora', 'rifallo', 'la stessa cosa'],
    en: ['try again', 'try that again', 'do it again', 'once more', 'the same thing'],
    es: ['inténtalo de nuevo', 'repite'],
    fr: ['réessaie', 'recommence'],
    de: ['versuch es nochmal', 'wiederhole'],
  },
  describe: () => 'Try the failed step again',
});
