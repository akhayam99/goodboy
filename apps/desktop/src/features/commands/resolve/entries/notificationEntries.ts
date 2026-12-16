import type { AppStore } from '../../../../store/store';
import {
  notificationGroupKey,
  sortNotificationGroupsNewestFirst,
} from '../../../notifications/grouping';
import { activityOf } from '../activityOf';
import type { IndexEntry } from '../indexEntry';

type Params = {
  readonly state: AppStore;
};

export const notificationEntries = ({ state }: Params): ReadonlyArray<IndexEntry> =>
  sortNotificationGroupsNewestFirst({ notifications: state.notifications }).flatMap(
    (group): ReadonlyArray<IndexEntry> => {
      const [latest] = group;
      if (latest === undefined) {
        return [];
      }
      return [
        {
          value: notificationGroupKey({ group }),
          label: latest.title,
          secondary: latest.body === null || latest.body === '' ? [] : [latest.body],
          detail: null,
          sessionId: latest.sessionId,
          projectId: null,
          activityAt: activityOf({ iso: latest.ts }),
        },
      ];
    },
  );
