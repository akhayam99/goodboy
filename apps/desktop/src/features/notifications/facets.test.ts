// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { Notification, NotificationCountBucket } from '@goodboy/db';
import { brandId, type IsoDateTime, type ProviderId, type SessionId } from '@goodboy/types';
import {
  NO_NOTIFICATION_FILTERS,
  countNotificationFacets,
  filterNotificationGroups,
} from './facets';

const buildNotification = (overrides: Partial<Notification> = {}): Notification => ({
  id: 'n1',
  ts: '2026-09-02T10:00:00.000Z' as IsoDateTime,
  kind: 'error',
  title: 'Failure',
  body: null,
  severity: 'error',
  sessionId: null,
  workspaceId: null,
  read: false,
  action: null,
  coalesceKey: null,
  actedAt: null,
  ...overrides,
});

const bucket = (overrides: Partial<NotificationCountBucket> = {}): NotificationCountBucket => ({
  severity: 'error',
  kind: 'error',
  hasSession: false,
  hasAction: false,
  actionKind: null,
  isActed: false,
  read: true,
  inWorkspace: true,
  count: 1,
  ...overrides,
});

describe('notification facets', () => {
  it('matches a group when one member satisfies the view', () => {
    const readError = buildNotification({ id: 'read-error', read: true });
    const unreadWarning = buildNotification({ id: 'unread-warning', severity: 'warning' });

    expect(
      filterNotificationGroups({
        groups: [[readError, unreadWarning], [readError]],
        filters: { view: 'unread' },
      }),
    ).toEqual([[readError, unreadWarning]]);
  });

  it('keeps a retry or an update under needs action and drops a pointer, acted or not', () => {
    const retry = buildNotification({ id: 'retry', action: { kind: 'retry-update' } });
    const open = buildNotification({
      id: 'open',
      action: { kind: 'open-budget', sessionId: null },
    });
    const update = buildNotification({
      id: 'update',
      action: { kind: 'update-provider-cli', providerId: brandId<ProviderId>({ value: 'codex' }) },
    });
    const filters = { ...NO_NOTIFICATION_FILTERS, view: 'action' } as const;

    expect(filterNotificationGroups({ groups: [[retry], [open], [update]], filters })).toEqual([
      [retry],
      [update],
    ]);
  });

  it('counts only debts that were not acted on in the needs action view', () => {
    const buckets = [
      bucket({ count: 2, hasAction: true, actionKind: 'retry-publication' }),
      bucket({ count: 3, hasAction: true, actionKind: 'open-activity' }),
      bucket({ count: 4, hasAction: true, actionKind: 'open-activity', isActed: true }),
      bucket({ count: 5, hasAction: true, actionKind: 'retry-update', isActed: true }),
    ];

    const counts = countNotificationFacets({
      buckets,
      filters: NO_NOTIFICATION_FILTERS,
      isWorkspaceScoped: false,
    });

    expect(counts.view.action).toBe(2);
    expect(counts.view.all).toBe(14);
  });

  it('counts each view inside the workspace scope', () => {
    const buckets = [
      bucket({ count: 4, read: false }),
      bucket({ severity: 'warning', count: 2, hasAction: true }),
      bucket({ severity: 'success', kind: 'pr-created', count: 3, hasSession: true }),
      bucket({ count: 5, inWorkspace: false }),
    ];

    expect(
      countNotificationFacets({ buckets, filters: { view: 'unread' }, isWorkspaceScoped: true }),
    ).toEqual({ total: 9, unread: 4, matching: 4, view: { all: 9, unread: 4, action: 0 } });
  });
});
