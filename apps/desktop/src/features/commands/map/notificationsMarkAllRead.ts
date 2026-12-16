import { notificationScopeFactsOf } from '../../notifications/notificationScopeFactsOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { notificationScopeSeenOf } from './notificationScopeSeenOf';
import { SEEN_CHANGED } from './seenChanged';

type NoArgs = Record<never, never>;

export const NOTIFICATIONS_MARK_ALL_READ: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'notifications.markAllRead',
    area: 'notifications',
    page: 'anywhere',
    args: {},
    effect: 'write',
    risk: 'act',
    undo: 'none',
    phrases: {
      it: ['segna tutte le notifiche come lette'],
      en: ['mark all notifications as read'],
      es: ['marca todas las notificaciones como leídas'],
      fr: ['marque toutes les notifications comme lues'],
      de: ['markier alle Benachrichtigungen als gelesen'],
    },
    pre: ({ state }) =>
      notificationScopeFactsOf({ state }).unread > 0
        ? null
        : { reason: 'Every notification is already read.' },
    seen: ({ state }) => notificationScopeSeenOf({ state }),
    describe: ({ state }) =>
      `Mark every notification ${notificationScopeFactsOf({ state }).placeText} as read`,
    run: async ({ env, seen }) => {
      const state = env.getState();
      if (seen === undefined || seen.scope !== notificationScopeSeenOf({ state }).scope) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      try {
        await state.markNotificationsRead();
      } catch {
        return { isOk: false, reason: "Couldn't mark the notifications as read." };
      }
      return { isOk: true, touched: [] };
    },
  },
});
