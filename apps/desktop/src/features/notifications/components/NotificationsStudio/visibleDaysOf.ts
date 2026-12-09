import type { Notification } from '@goodboy/db';
import { groupByDay } from '../../../../shared/utils/groupByDay';
import { notificationGroupKey, sortNotificationGroupsNewestFirst } from '../../grouping';
import { filterNotificationGroups, type NotificationFilters } from '../../facets';

type Params = {
  readonly notifications: ReadonlyArray<Notification>;
  readonly filters: NotificationFilters;
};

export const visibleDaysOf = ({ notifications, filters }: Params) => {
  const groups = sortNotificationGroupsNewestFirst({ notifications });
  const visibleGroups = filterNotificationGroups({ groups, filters });
  const days = groupByDay({
    items: visibleGroups,
    timestampOf: (group) => group[0]?.ts ?? '',
    now: new Date(),
  });
  const orderedGroups = days.flatMap((entry) => entry.items);
  const visibleKeys = orderedGroups.map((group) => notificationGroupKey({ group }));
  return { visibleGroups, days, orderedGroups, visibleKeys };
};
