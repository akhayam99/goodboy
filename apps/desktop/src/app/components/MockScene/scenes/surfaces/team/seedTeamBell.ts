import type { Notification } from '@goodboy/db';
import { brandId, type IsoDateTime, type TeamThreadKey } from '@goodboy/types';
import { useAppStore } from '../../../../../../store';
import { WORKSPACE_ID } from '../../BoardScene';

type Params = TeamThreadKey & {
  readonly reasonTs: string;
};

type LineParams = {
  readonly index: number;
  readonly title: string;
  readonly body: string;
  readonly key: Params;
};

const MINUTE_MS = 60_000;

const lineOf = ({ index, title, body, key }: LineParams): Notification => ({
  id: `mock-team-call-${index}`,
  ts: brandId<IsoDateTime>({
    value: new Date(Date.now() - (index + 1) * 4 * MINUTE_MS).toISOString(),
  }),
  sessionId: null,
  workspaceId: WORKSPACE_ID,
  read: index === 3,
  action: { kind: 'open-team-thread', workspaceId: WORKSPACE_ID, ...key },
  coalesceKey: `team:mock:${index}`,
  actedAt: null,
  kind: 'team',
  title,
  body,
  severity: 'info',
});

export const seedTeamBell = ({ channelId, threadTs, reasonTs }: Params): void => {
  const key = { channelId, threadTs, reasonTs };
  const notifications = [
    { title: 'Nora Vale named you', body: '#payments-api' },
    { title: 'Omar Teller wrote to you', body: 'Direct message' },
    {
      title: 'Maximiliana Featherstonehaugh-Cholmondeley (Payments, on call) named your group',
      body: '#customer-northwind-settlement-export-and-reconciliation-war-room',
    },
    { title: 'Dana Ortiz named you', body: '#incident-northwind' },
  ].map((line, index) => lineOf({ ...line, index, key }));
  useAppStore.setState({
    notifications,
    notificationCounts: notifications.map(({ severity, kind, action, read: isRead }) => ({
      severity,
      kind,
      hasSession: false,
      hasAction: true,
      actionKind: action?.kind ?? null,
      isActed: false,
      read: isRead,
      inWorkspace: true,
      count: 1,
    })),
    hasOlderNotifications: false,
    notificationsLoading: false,
    loadNotifications: async () => undefined,
    markNotificationsRead: async () => undefined,
    markNotificationRead: async () => undefined,
  });
};
