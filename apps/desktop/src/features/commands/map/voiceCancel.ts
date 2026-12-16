import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_CANCEL: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.cancel',
  control: 'cancel',
  args: {},
  phrases: {
    it: ['stop, annulla', 'lascia stare', 'no, annulla', 'no', 'annulla', 'ferma', 'basta'],
    en: ['cancel that', 'never mind', 'stop', 'no', 'cancel'],
    es: ['cancela', 'para', 'no', 'déjalo'],
    fr: ['annule', 'arrête', 'non', 'laisse tomber'],
    de: ['abbrechen', 'stopp', 'nein', 'lass es'],
  },
  describe: () => 'Cancel what is running',
});
