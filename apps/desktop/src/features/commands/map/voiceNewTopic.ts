import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_NEW_TOPIC: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.newTopic',
  control: 'newTopic',
  args: {},
  phrases: {
    it: ['nuovo argomento', 'cambiamo argomento', 'lascia stare quello di prima'],
    en: ['new topic', 'forget that', 'change of topic', 'scratch that'],
  },
  describe: () => 'Start a new topic',
});
