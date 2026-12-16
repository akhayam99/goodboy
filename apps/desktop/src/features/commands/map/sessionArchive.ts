import type { AnyVoiceCommand } from '../voiceCommand';
import { sessionActionCommand } from './sessionActionCommand';

export const SESSION_ARCHIVE: AnyVoiceCommand = sessionActionCommand({
  actionId: 'session.archive',
  verb: 'Archive',
  effect: 'write',
  undo: 'toast',
  restoredText: 'Session restored',
  unchanged: 'The session was not archived. It is still open.',
  phrases: {
    it: ['metti via questa sessione', 'archivia questa sessione', 'archivia la sessione'],
    en: ['archive this session', 'archive the session'],
  },
});
