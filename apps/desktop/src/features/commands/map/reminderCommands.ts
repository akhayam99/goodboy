import { SPOKEN_TOMORROW } from '../../actions/kinds/SPOKEN_TOMORROW';
import type { AnyVoiceCommand } from '../voiceCommand';
import { reminderActionCommand } from './reminderActionCommand';

export const REMINDER_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  reminderActionCommand({
    actionId: 'reminder.open',
    verb: 'Open',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ['apri il promemoria'],
      en: ['open the reminder'],
      es: ['abre el recordatorio'],
      fr: ['ouvre le rappel'],
      de: ['öffne die Erinnerung'],
    },
  }),
  reminderActionCommand({
    actionId: 'reminder.snoozeHour',
    verb: 'Snooze for an hour',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Snooze undone',
    phrases: {
      it: ["rimanda il promemoria di un'ora"],
      en: ['snooze the reminder for an hour'],
      es: ['pospón el recordatorio una hora'],
      fr: ["repousse le rappel d'une heure"],
      de: ['schieb die Erinnerung um eine Stunde'],
    },
  }),
  reminderActionCommand({
    actionId: 'reminder.snoozeTomorrow',
    choice: SPOKEN_TOMORROW,
    verb: 'Snooze until tomorrow',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Snooze undone',
    phrases: {
      it: ['rimanda il promemoria a domani'],
      en: ['snooze the reminder until tomorrow'],
      es: ['pospón el recordatorio hasta mañana'],
      fr: ['repousse le rappel à demain'],
      de: ['schieb die Erinnerung auf morgen'],
    },
  }),
  reminderActionCommand({
    actionId: 'reminder.markDone',
    verb: 'Mark done',
    effect: 'write',
    undo: 'toast',
    restoredText: 'Reminder open again',
    phrases: {
      it: ['segna il promemoria come fatto', 'promemoria fatto'],
      en: ['mark the reminder done', 'reminder done'],
      es: ['marca el recordatorio como hecho'],
      fr: ['marque le rappel comme fait'],
      de: ['markier die Erinnerung als erledigt'],
    },
  }),
];
