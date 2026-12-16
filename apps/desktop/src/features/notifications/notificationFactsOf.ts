import type { AppStore } from '../../store/store';
import type { NotificationFacts } from '../actions/kinds/notification';
import { mapNotificationAction } from './components/NotificationToastBridge/mapNotificationAction';
import { notificationGroupKey, sortNotificationGroupsNewestFirst } from './grouping';
import { markPointersActed } from './markPointersActed';

type Params = {
  readonly state: AppStore;
  readonly key: string;
};

export const notificationFactsOf = ({ state, key }: Params): NotificationFacts | null => {
  const group = sortNotificationGroupsNewestFirst({ notifications: state.notifications }).find(
    (candidate) => notificationGroupKey({ group: candidate }) === key,
  );
  const latest = group?.[0];
  if (group === undefined || latest === undefined) {
    return null;
  }
  const action = mapNotificationAction({ store: state, notification: latest });
  return {
    ids: group.map((notification) => notification.id),
    unreadIds: group.filter((notification) => !notification.read).map(({ id }) => id),
    title: latest.title,
    body: latest.body,
    severity: latest.severity,
    open:
      action === undefined
        ? null
        : {
            label: action.label,
            run: () => {
              action.onClick();
              markPointersActed({ notifications: group });
            },
          },
  };
};
