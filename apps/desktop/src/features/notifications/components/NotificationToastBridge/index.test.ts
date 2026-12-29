import { describe, expect, it } from 'vitest';
import type { Notification, NotificationSeverity } from '@goodboy/db';
import type { IsoDateTime, Session, SessionId, Workspace, WorkspaceId } from '@goodboy/types';
import { notificationContext, pickFreshFailures } from './';

type NotifOverride = {
  id: string;
  ts?: string;
  severity?: NotificationSeverity;
  title?: string;
  body?: string | null;
  sessionId?: SessionId | null;
  workspaceId?: WorkspaceId | null;
  isRead?: boolean;
};

function notif(over: NotifOverride): Notification {
  return {
    id: over.id,
    ts: (over.ts ?? '2026-06-05T12:00:00.000Z') as IsoDateTime,
    kind: 'error',
    title: over.title ?? 'something failed',
    body: over.body ?? null,
    severity: over.severity ?? 'error',
    sessionId: over.sessionId ?? null,
    workspaceId: over.workspaceId ?? null,
    read: over.isRead ?? false,
    action: null,
    coalesceKey: null,
    actedAt: null,
  };
}

const SINCE = new Date('2026-06-05T12:00:00.000Z').getTime();

describe('pickFreshFailures', () => {
  it('returns only errors and warnings newer than the cutoff', () => {
    const seen = new Set<string>();
    const list = [
      notif({ id: 'old', ts: '2026-06-05T11:59:59.000Z', severity: 'error' }),
      notif({ id: 'e1', ts: '2026-06-05T12:00:01.000Z', severity: 'error' }),
      notif({ id: 'w1', ts: '2026-06-05T12:00:02.000Z', severity: 'warning' }),
      notif({ id: 'i1', ts: '2026-06-05T12:00:03.000Z', severity: 'info' }),
      notif({ id: 's1', ts: '2026-06-05T12:00:04.000Z', severity: 'success' }),
    ];
    expect(pickFreshFailures(list, seen, SINCE).map((n) => n.id)).toEqual(['e1', 'w1']);
  });

  it('leaves who named me in Slack to the bell', () => {
    const call: Notification = { ...notif({ id: 'call', severity: 'info' }), kind: 'team' };
    expect(pickFreshFailures([call], new Set(), 0)).toEqual([]);
  });

  it('never previews a failure that was born read because the screen already shows it', () => {
    const seen = new Set<string>();
    const list = [
      notif({ id: 'shown', ts: '2026-06-05T12:00:01.000Z', isRead: true }),
      notif({ id: 'e1', ts: '2026-06-05T12:00:02.000Z' }),
    ];
    expect(pickFreshFailures(list, seen, SINCE).map((n) => n.id)).toEqual(['e1']);
  });

  it('marks every scanned id seen so historical and ignored ones never toast', () => {
    const seen = new Set<string>();
    const list = [
      notif({ id: 'old', ts: '2026-06-05T11:59:59.000Z' }),
      notif({ id: 'i1', ts: '2026-06-05T12:00:03.000Z', severity: 'info' }),
    ];
    pickFreshFailures(list, seen, SINCE);
    expect(seen).toEqual(new Set(['old', 'i1']));
  });

  it('does not return a notification twice across calls', () => {
    const seen = new Set<string>();
    const list = [notif({ id: 'e1', ts: '2026-06-05T12:00:01.000Z' })];
    expect(pickFreshFailures(list, seen, SINCE).map((n) => n.id)).toEqual(['e1']);
    expect(pickFreshFailures(list, seen, SINCE)).toEqual([]);
  });
});

describe('notificationContext', () => {
  const workspaces = [{ id: 'w1' as WorkspaceId, name: 'storefront-web' } as Workspace];
  const sessions = [{ id: 's1' as SessionId, goal: 'GRW-902 change therapist' } as Session];

  it('joins workspace name and session goal', () => {
    const n = notif({ id: 'n', workspaceId: 'w1' as WorkspaceId, sessionId: 's1' as SessionId });
    expect(notificationContext(n, sessions, workspaces)).toBe(
      'storefront-web · GRW-902 change therapist',
    );
  });

  it('names a blank goal the way every session row does', () => {
    const blank = [{ id: 's2' as SessionId, goal: '   ' } as Session];
    const n = notif({ id: 'n', sessionId: 's2' as SessionId });
    expect(notificationContext(n, blank, workspaces)).toBe('Untitled session');
  });

  it('returns undefined when neither session nor workspace resolves', () => {
    expect(notificationContext(notif({ id: 'n' }), sessions, workspaces)).toBeUndefined();
  });
});
