import type { AnyVoiceCommand } from '../voiceCommand';
import { captureAddCommand } from './captureAddCommand';

export const REMINDER_CREATE: AnyVoiceCommand = captureAddCommand({
  id: 'reminder.create',
  kindOverride: 'reminder',
  verb: 'Set a reminder',
  empty: 'Say what to be reminded of, and when.',
  phrases: {
    it: ['crea un promemoria', 'metti un promemoria', 'ricordami alle'],
    en: ['set a reminder', 'create a reminder', 'remind me at'],
    es: ['crea un recordatorio'],
    fr: ['crée un rappel'],
    de: ['erstelle eine Erinnerung'],
  },
});
