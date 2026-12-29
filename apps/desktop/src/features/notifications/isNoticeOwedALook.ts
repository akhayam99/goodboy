import type { Notification } from '@goodboy/db';

type Params = {
  readonly notice: Pick<Notification, 'kind' | 'severity' | 'read'>;
};

export const isNoticeOwedALook = ({ notice: { kind, severity, read: isRead } }: Params): boolean =>
  !isRead && (severity === 'error' || severity === 'warning' || kind === 'team');
