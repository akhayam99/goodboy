import type { AnyVoiceCommand } from '../voiceCommand';
import { sessionActionCommand } from './sessionActionCommand';

export const SESSION_OPEN: AnyVoiceCommand = sessionActionCommand({
  actionId: 'session.open',
  verb: 'Open',
  effect: 'navigate',
  undo: 'none',
  phrases: {
    it: ['apri la sessione', 'portami alla sessione'],
    en: ['open the session', 'go to the session'],
  },
});
