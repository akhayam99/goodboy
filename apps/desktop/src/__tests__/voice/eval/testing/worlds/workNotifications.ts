import type { Notification, NotificationCountBucket } from '@goodboy/db';
import type { SessionId } from '@goodboy/types';
import type { WorldBuilder, WorldParams } from './caseWorld';
import { workCaseWorld } from './workCaseWorld';
import { workDayAt } from './workDayAt';

type RowParams = {
  readonly fx: WorldParams['fx'];
  readonly id: string;
  readonly title: string;
  readonly body: string;
  readonly sessionId: SessionId | null;
  readonly day: number;
  readonly isRead: boolean;
};

const rowOf = ({ fx, id, title, body, sessionId, day, isRead }: RowParams): Notification => ({
  id,
  ts: workDayAt({ day }),
  kind: 'error',
  title,
  body,
  severity: 'error',
  sessionId,
  workspaceId: fx.workspace.id,
  read: isRead,
  action: sessionId === null ? null : { kind: 'open-activity', sessionId },
  coalesceKey: null,
  actedAt: null,
});

type BucketParams = {
  readonly row: Notification;
};

const bucketOf = ({ row }: BucketParams): NotificationCountBucket => ({
  severity: row.severity,
  kind: row.kind,
  hasSession: row.sessionId !== null,
  hasAction: row.action !== null,
  actionKind: row.action?.kind ?? null,
  isActed: false,
  read: row.read,
  inWorkspace: true,
  count: 1,
});

export const workNotifications: WorldBuilder = ({ fx, commandId }) => {
  if (!commandId.startsWith('notification.') && !commandId.startsWith('notifications.')) {
    return null;
  }
  const rows = [
    rowOf({
      fx,
      id: 'notification-push',
      title: 'Push failed',
      body: 'The push of nw/webhook-retry was rejected',
      sessionId: fx.s2.id,
      day: 15,
      isRead: commandId === 'notification.markUnread',
    }),
    rowOf({
      fx,
      id: 'notification-build',
      title: 'Build failed',
      body: 'ledger-core checks did not pass',
      sessionId: fx.s1.id,
      day: 14,
      isRead: false,
    }),
    rowOf({
      fx,
      id: 'notification-sync',
      title: 'Sync stalled',
      body: 'notify-relay stopped answering',
      sessionId: null,
      day: 13,
      isRead: true,
    }),
  ];
  return workCaseWorld({
    state: {
      notifications: rows,
      notificationCounts: rows.map((row) => bucketOf({ row })),
    },
  });
};
