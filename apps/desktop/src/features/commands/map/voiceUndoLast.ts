import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_UNDO_LAST: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.undoLast',
  control: 'undo',
  args: {},
  phrases: {
    it: [
      'annulla quello che hai fatto',
      'torna come prima',
      "annulla l'ultimo",
      'annulla ultimo',
      "annulla l'ultima cosa fatta",
      "annulla l'ultima cosa",
    ],
    en: ['undo that', 'put it back', 'undo', 'undo the last one', 'undo the last thing'],
    es: ['deshaz eso', 'deshacer'],
    fr: ['annule le dernier', 'défais ça'],
    de: ['mach das rückgängig', 'rückgängig'],
  },
  describe: () => 'Undo the last thing',
});
