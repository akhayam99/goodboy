import type { AnyVoiceCommand } from '../voiceCommand';
import { captureAddCommand } from './captureAddCommand';

export const CAPTURE_ADD: AnyVoiceCommand = captureAddCommand({
  id: 'capture.add',
  kindOverride: null,
  verb: 'Jot down',
  empty: 'Say what to jot down.',
  phrases: {
    it: ['annota', 'ricordami di', 'segnati'],
    en: ['jot down', 'remind me to', 'note that'],
    es: ['apunta', 'recuérdame'],
    fr: ['note', 'rappelle-moi de'],
    de: ['notier', 'erinnere mich daran'],
  },
});
