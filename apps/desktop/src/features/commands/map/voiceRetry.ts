import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_RETRY: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.retry',
  control: 'retry',
  args: {},
  phrases: {
    it: ['riprova', 'prova di nuovo'],
    en: ['try again', 'try that again'],
  },
  describe: () => 'Try the failed step again',
});
