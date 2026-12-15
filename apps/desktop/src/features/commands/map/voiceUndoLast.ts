import type { AnyVoiceCommand } from '../voiceCommand';
import { controlCommand } from './controlCommand';

type NoArgs = Record<never, never>;

export const VOICE_UNDO_LAST: AnyVoiceCommand = controlCommand<NoArgs>({
  id: 'voice.undoLast',
  control: 'undo',
  args: {},
  phrases: {
    it: ['annulla quello che hai fatto', 'torna come prima'],
    en: ['undo that', 'put it back'],
  },
  describe: () => 'Undo the last thing',
});
