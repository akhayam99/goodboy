import type { AnyVoiceCommand } from '../voiceCommand';
import { notificationActionCommand } from './notificationActionCommand';
import { NOTIFICATIONS_DELETE_ALL } from './notificationsDeleteAll';
import { NOTIFICATIONS_MARK_ALL_READ } from './notificationsMarkAllRead';

export const NOTIFICATION_COMMANDS: ReadonlyArray<AnyVoiceCommand> = [
  notificationActionCommand({
    actionId: 'notification.open',
    verb: 'Open',
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['apri la notifica'],
      en: ['open the notification'],
      es: ['abre la notificación'],
      fr: ['ouvre la notification'],
      de: ['öffne die Benachrichtigung'],
    },
  }),
  notificationActionCommand({
    actionId: 'notification.markRead',
    verb: 'Mark as read',
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['segna la notifica come letta'],
      en: ['mark the notification as read'],
      es: ['marca la notificación como leída'],
      fr: ['marque la notification comme lue'],
      de: ['markier die Benachrichtigung als gelesen'],
    },
  }),
  notificationActionCommand({
    actionId: 'notification.markUnread',
    verb: 'Mark as unread',
    effect: 'write',
    undo: { inverse: 'notification.markRead' },
    hasInverse: true,
    restoredText: 'Notification read again',
    phrases: {
      it: ['segna la notifica come da leggere'],
      en: ['mark the notification as unread'],
      es: ['marca la notificación como no leída'],
      fr: ['marque la notification comme non lue'],
      de: ['markier die Benachrichtigung als ungelesen'],
    },
  }),
  notificationActionCommand({
    actionId: 'notification.report',
    verb: 'Report',
    effect: 'navigate',
    undo: 'none',
    phrases: {
      it: ["segnala l'errore della notifica"],
      en: ['report the error in the notification'],
      es: ['informa del error de la notificación'],
      fr: ["signale l'erreur de la notification"],
      de: ['melde den Fehler aus der Benachrichtigung'],
    },
  }),
  notificationActionCommand({
    actionId: 'notification.delete',
    verb: 'Delete',
    effect: 'delete',
    undo: 'toast',
    restoredText: 'Notification back',
    phrases: {
      it: ['cancella la notifica'],
      en: ['delete the notification'],
      es: ['borra la notificación'],
      fr: ['supprime la notification'],
      de: ['lösch die Benachrichtigung'],
    },
  }),
  NOTIFICATIONS_MARK_ALL_READ,
  NOTIFICATIONS_DELETE_ALL,
];
