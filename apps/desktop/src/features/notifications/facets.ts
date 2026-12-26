import type { Notification, NotificationCountBucket, NotificationSeverity } from '@goodboy/db';
import { isNotificationDebt, notificationActionClass } from './actionClass';
import { notificationBadgeOf } from './notificationBadgeOf';

export type NotificationView = 'all' | 'unread' | 'action';

export const NOTIFICATION_VIEWS = [
  'all',
  'unread',
  'action',
] as const satisfies ReadonlyArray<NotificationView>;

export type NotificationFilters = {
  readonly view: NotificationView;
};

export const NO_NOTIFICATION_FILTERS = {
  view: 'all',
} as const satisfies NotificationFilters;

type NotificationFacts = {
  readonly severity: NotificationSeverity;
  readonly isOwed: boolean;
  readonly read: boolean;
};

type MatchParams = {
  readonly facts: NotificationFacts;
  readonly filters: NotificationFilters;
};

type ViewMatchParams = {
  readonly facts: NotificationFacts;
  readonly view: NotificationView;
};

const matchesView = ({ facts, view }: ViewMatchParams): boolean => {
  switch (view) {
    case 'all':
      return true;
    case 'unread':
      return !facts.read && (facts.severity === 'error' || facts.severity === 'warning');
    case 'action':
      return facts.isOwed;
    default: {
      const exhaustive: never = view;
      return exhaustive;
    }
  }
};

const matchesFilters = ({ facts, filters }: MatchParams): boolean =>
  matchesView({ facts, view: filters.view });

type NotificationFactsParams = {
  readonly notification: Notification;
};

const notificationFacts = ({ notification }: NotificationFactsParams): NotificationFacts => ({
  severity: notification.severity,
  isOwed: isNotificationDebt({ notification }) && notification.actedAt === null,
  read: notification.read,
});

type BucketFactsParams = {
  readonly bucket: NotificationCountBucket;
};

const bucketFacts = ({ bucket }: BucketFactsParams): NotificationFacts => ({
  severity: bucket.severity,
  isOwed:
    bucket.actionKind !== null &&
    notificationActionClass({ kind: bucket.actionKind }) === 'debt' &&
    !bucket.isActed,
  read: bucket.read,
});

type NotificationMatchesParams = {
  readonly notification: Notification;
  readonly filters: NotificationFilters;
};

export const notificationMatches = ({ notification, filters }: NotificationMatchesParams) =>
  matchesFilters({ facts: notificationFacts({ notification }), filters });

type FilterGroupsParams = {
  readonly groups: ReadonlyArray<ReadonlyArray<Notification>>;
  readonly filters: NotificationFilters;
};

export const filterNotificationGroups = ({ groups, filters }: FilterGroupsParams) =>
  groups.filter((group) =>
    group.some((notification) => notificationMatches({ notification, filters })),
  );

export type NotificationFacetCounts = {
  readonly total: number;
  readonly unread: number;
  readonly matching: number;
  readonly view: Readonly<Record<NotificationView, number>>;
};

type CountFacetsParams = {
  readonly buckets: ReadonlyArray<NotificationCountBucket>;
  readonly filters: NotificationFilters;
  readonly isWorkspaceScoped: boolean;
};

type SumParams = {
  readonly buckets: ReadonlyArray<NotificationCountBucket>;
};

const sum = ({ buckets }: SumParams): number =>
  buckets.reduce((total, bucket) => total + bucket.count, 0);

export const countNotificationFacets = ({
  buckets,
  filters,
  isWorkspaceScoped,
}: CountFacetsParams): NotificationFacetCounts => {
  const scoped = isWorkspaceScoped ? buckets.filter((bucket) => bucket.inWorkspace) : buckets;
  const countOf = ({ view }: Pick<NotificationFilters, 'view'>): number =>
    sum({
      buckets: scoped.filter((bucket) => matchesView({ facts: bucketFacts({ bucket }), view })),
    });
  return {
    total: sum({ buckets: scoped }),
    unread: notificationBadgeOf({ buckets: scoped, isWorkspaceScoped: false }),
    matching: countOf(filters),
    view: {
      all: countOf({ view: 'all' }),
      unread: countOf({ view: 'unread' }),
      action: countOf({ view: 'action' }),
    },
  };
};
