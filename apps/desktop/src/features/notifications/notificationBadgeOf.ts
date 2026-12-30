import type { NotificationCountBucket } from '@goodboy/db';
import { isNoticeOwedALook } from './isNoticeOwedALook';

type Params = {
  readonly buckets: ReadonlyArray<NotificationCountBucket>;
  readonly isWorkspaceScoped: boolean;
};

export const notificationBadgeOf = ({ buckets, isWorkspaceScoped }: Params): number =>
  buckets.reduce(
    (total, bucket) =>
      isNoticeOwedALook({ notice: bucket }) && (!isWorkspaceScoped || bucket.inWorkspace)
        ? total + bucket.count
        : total,
    0,
  );
