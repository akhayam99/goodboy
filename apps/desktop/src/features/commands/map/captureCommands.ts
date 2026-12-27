import type { AnyVoiceCommand } from '../voiceCommand';
import { CAPTURE_LINE_EDIT } from './captureLineEdit';
import { captureLineCommand } from './captureLineCommand';
import { doneLaneCommand } from './doneLaneCommand';

export const CAPTURE_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  CAPTURE_LINE_EDIT,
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
    actionId: 'captureLine.stopRepeat',
    verb: 'Stop repeating',
    effect: 'write',
    risk: 'act',
    undo: 'toast',
    restoredText: 'It repeats again',
    unchanged: 'The reminder did not change.',
    phrases: {
      it: ['smetti di ripetere il promemoria'],
      en: ['stop repeating the reminder'],
      es: ['deja de repetir el recordatorio'],
      fr: ['arrête de répéter le rappel'],
      de: ['wiederhole die Erinnerung nicht mehr'],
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
