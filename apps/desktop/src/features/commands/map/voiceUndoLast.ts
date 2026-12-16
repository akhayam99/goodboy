import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_UNDO_LAST: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.undoLast',
  control: 'undo',
  args: {},
  phrases: {
    it: ['annulla quello che hai fatto', 'torna come prima', "annulla l'ultimo", 'annulla ultimo'],
    en: ['undo that', 'put it back', 'undo'],
    es: ['deshaz eso', 'deshacer'],
    fr: ['annule le dernier', 'défais ça'],
    de: ['mach das rückgängig', 'rückgängig'],
  },
  describe: () => 'Undo the last thing',
});
