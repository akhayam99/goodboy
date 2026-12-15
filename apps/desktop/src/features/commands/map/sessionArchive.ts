import type { AnyVoiceCommand } from '../voiceCommand';
import { sessionActionCommand } from './sessionActionCommand';

export const SESSION_ARCHIVE: AnyVoiceCommand = sessionActionCommand({
  actionId: 'session.archive',
  verb: 'Archive',
  effect: 'write',
  undo: 'toast',
  phrases: {
    it: ['archivia questa sessione', 'archivia la sessione'],
    en: ['archive this session', 'archive the session'],
  },
});
