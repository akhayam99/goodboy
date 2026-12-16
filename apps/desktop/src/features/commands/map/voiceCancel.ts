import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_CANCEL: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.cancel',
  control: 'cancel',
  args: {},
  phrases: {
    it: ['stop, annulla', 'lascia stare', 'no, annulla', 'no'],
    en: ['cancel that', 'never mind', 'stop', 'no'],
  },
  describe: () => 'Cancel what is running',
});
