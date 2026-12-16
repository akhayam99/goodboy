import type { AnyVoiceCommand } from '../voiceCommand';
import { CAPTURE_LINE_EDIT } from './captureLineEdit';
import { captureLineCommand } from './captureLineCommand';
import { doneLaneCommand } from './doneLaneCommand';

export const CAPTURE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  CAPTURE_LINE_EDIT,
  captureLineCommand({
    actionId: 'captureLine.snoozeHour',
    verb: 'Snooze for an hour',
    effect: 'write',
    risk: 'reversible',
    undo: 'toast',
    restoredText: 'Snooze undone',
    unchanged: 'The line was not snoozed.',
    phrases: {
      it: ["posticipa il promemoria di un'ora", "rimanda di un'ora"],
      en: ['snooze this capture line for an hour', 'remind me in an hour'],
      es: ['pospón el recordatorio una hora'],
      fr: ["reporte le rappel d'une heure"],
      de: ['verschiebe die Erinnerung um eine Stunde'],
    },
  }),
  captureLineCommand({
    actionId: 'captureLine.snoozeTomorrow',
    verb: 'Snooze to tomorrow',
    effect: 'write',
    risk: 'reversible',
    undo: 'toast',
    restoredText: 'Snooze undone',
    unchanged: 'The line was not snoozed.',
    phrases: {
      it: ['rimanda questa nota a domani', 'posticipa a domani mattina'],
      en: ['snooze the reminder to tomorrow', 'push it to tomorrow morning'],
      es: ['pospón el recordatorio a mañana'],
      fr: ['reporte le rappel à demain'],
      de: ['verschiebe die Erinnerung auf morgen'],
    },
  }),
  captureLineCommand({
    actionId: 'captureLine.startSession',
    verb: 'Open a new session draft from',
    effect: 'write',
    risk: 'act',
    undo: 'none',
    unchanged: 'The session draft did not open.',
    phrases: {
      it: ['avvia una sessione da questo promemoria', 'inizia una sessione dalla riga'],
      en: ['start a session from this reminder', 'start a session from the line'],
      es: ['inicia una sesión desde el recordatorio'],
      fr: ['démarre une session depuis le rappel'],
      de: ['starte eine Sitzung aus der Erinnerung'],
    },
  }),
  captureLineCommand({
    actionId: 'captureLine.delete',
    verb: 'Delete',
    effect: 'delete',
    risk: 'confirm',
    undo: 'toast',
    restoredText: 'Line restored',
    unchanged: 'The line was not deleted.',
    phrases: {
      it: ['cancella il promemoria', 'elimina la riga'],
      en: ['delete the reminder', 'delete the line'],
      es: ['borra el recordatorio'],
      fr: ['supprime le rappel'],
      de: ['lösche die Erinnerung'],
    },
  }),
  doneLaneCommand({
    actionId: 'doneLane.archiveAll',
    what: 'all',
    phrases: {
      it: ['archivia tutte le sessioni finite', 'svuota la colonna fatto'],
      en: ['archive all done sessions', 'clear the done lane'],
      es: ['archiva todas las sesiones terminadas'],
      fr: ['archive toutes les sessions terminées'],
      de: ['archiviere alle erledigten Sitzungen'],
    },
  }),
  doneLaneCommand({
    actionId: 'doneLane.archiveOlder',
    what: 'the older',
    phrases: {
      it: ['archivia le sessioni finite più vecchie', 'archivia i fatti vecchi'],
      en: ['archive the older done sessions', 'archive old done sessions'],
      es: ['archiva las sesiones terminadas antiguas'],
      fr: ['archive les anciennes sessions terminées'],
      de: ['archiviere die älteren erledigten Sitzungen'],
    },
  }),
];
