import { countNoun } from '../../../shared/utils/countNoun';
import { notificationScopeFactsOf } from '../../notifications/notificationScopeFactsOf';
import type { AnyVoiceCommand } from '../voiceCommand';
import { commandFromStoreWrite } from '../wrap/commandFromStoreWrite';
import { notificationScopeSeenOf } from './notificationScopeSeenOf';
import { SEEN_CHANGED } from './seenChanged';

type NoArgs = Record<never, never>;

export const NOTIFICATIONS_DELETE_ALL: AnyVoiceCommand = commandFromStoreWrite<NoArgs>({
  command: {
    id: 'notifications.deleteAll',
    area: 'notifications',
    page: 'anywhere',
    args: {},
    effect: 'delete',
    risk: 'confirm',
    verb: 'Delete all',
    undo: 'none',
    phrases: {
      it: ['cancella tutte le notifiche'],
      en: ['delete all notifications'],
      es: ['borra todas las notificaciones'],
      fr: ['supprime toutes les notifications'],
      de: ['lösch alle Benachrichtigungen'],
    },
    pre: ({ state }) =>
      notificationScopeFactsOf({ state }).total > 0
        ? null
        : { reason: 'There are no notifications to delete.' },
    seen: ({ state }) => notificationScopeSeenOf({ state }),
    confirmNow: ({ state }) => {
      const facts = notificationScopeFactsOf({ state });
      return {
        text: `Delete ${countNoun({ count: facts.total, one: 'notification' })} ${facts.placeText}, read and unread. This can't be undone.`,
        verb: `Delete ${facts.total}`,
      };
    },
    describe: ({ state }) => {
      const facts = notificationScopeFactsOf({ state });
      return `Delete ${countNoun({ count: facts.total, one: 'notification' })} ${facts.placeText}`;
    },
    run: async ({ env, seen }) => {
      const state = env.getState();
      const now = notificationScopeSeenOf({ state });
      if (seen === undefined || seen.scope !== now.scope || seen.total !== now.total) {
        return { isOk: false, reason: SEEN_CHANGED };
      }
      try {
        await state.clearNotifications();
      } catch {
        return { isOk: false, reason: "Couldn't delete the notifications. They are still there." };
      }
      return { isOk: true, touched: [] };
    },
  },
});
