import type { FastEntry } from '../fastTypes';

export const WORK_BOARD_PATTERNS: ReadonlyArray<FastEntry> = [
  {
    commandId: 'calendar.view',
    fixed: { span: 'week' },
    phrases: {
      it: ['mostra la settimana', 'vista settimana'],
      en: ['show the week', 'week view'],
      es: ['muestra la semana'],
      fr: ['affiche la semaine'],
      de: ['zeig die woche'],
    },
  },
  {
    commandId: 'calendar.view',
    fixed: { span: 'day' },
    phrases: {
      it: ['mostra il giorno', 'vista giorno'],
      en: ['show the day', 'day view'],
      es: ['muestra el día'],
      fr: ['affiche la journée'],
      de: ['zeig den tag'],
    },
  },
  {
    commandId: 'capture.add',
    phrases: {
      it: ['annota {text}', 'ricordami di {text}'],
      en: ['jot down {text}', 'remind me to {text}'],
      es: ['apunta {text}'],
      fr: ['note {text}'],
      de: ['notier {text}'],
    },
  },
  {
    commandId: 'board.filter',
    phrases: {
      it: ['filtra la board per {project}', 'mostra solo {project}'],
      en: ['filter the board by {project}', 'show only {project}'],
    },
  },
  {
    commandId: 'reminder.create',
    phrases: {
      it: ['crea un promemoria {text}', 'metti un promemoria {text}'],
      en: ['set a reminder {text}', 'create a reminder {text}'],
    },
  },
  {
    commandId: 'reminder.create',
    isLeadKept: true,
    phrases: {
      it: ['ricordami alle {text}'],
      en: ['remind me at {text}'],
    },
  },
  {
    commandId: 'reminder.markDone',
    phrases: {
      it: ['segna come fatto il promemoria {reminder}'],
      en: ['mark the {reminder} reminder done'],
    },
  },
  {
    commandId: 'reminder.snoozeHour',
    phrases: {
      it: ["rimanda di un'ora il promemoria {reminder}"],
      en: ['snooze the {reminder} reminder for an hour'],
    },
  },
  {
    commandId: 'notification.open',
    phrases: {
      it: ['apri la notifica {notification}'],
      en: ['open the {notification} notification'],
    },
  },
  {
    commandId: 'task.open',
    phrases: {
      it: ['apri la task {task}'],
      en: ['open task {task}'],
    },
  },
  {
    commandId: 'meeting.delete',
    phrases: {
      it: ['cancella la trascrizione di {meeting}'],
      en: ['delete the transcript of {meeting}'],
    },
  },
];
