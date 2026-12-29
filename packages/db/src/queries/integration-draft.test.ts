import { describe, expect, it } from 'vitest';
import type { SessionId, WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  claimIntegrationDraft,
  discardIntegrationDraft,
  listOpenSlackDrafts,
  listOpenSlackDraftsForSession,
  listPendingIntegrationDraftsForWorkspace,
  listUnsettledSlackDrafts,
  reclaimIntegrationDraft,
  settleIntegrationDraft,
} from './integration-draft';

const workspaceId = 'w1' as WorkspaceId;
const sessionId = 's1' as SessionId;

async function seed() {
  const db = await makeMigratedTestDatabase();
  const now = Date.now();
  await db.execute(
    `INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)`,
    [workspaceId, 'ws', '/tmp/ws', now, now],
  );
  await db.execute(
    `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
    [sessionId, workspaceId, 'goal', 'idle', now, now],
  );
  return db;
}

async function insertDraft(
  db: Awaited<ReturnType<typeof seed>>,
  params: {
    id: string;
    verb?: string;
    target: Record<string, string>;
    body?: string;
    status?: string;
  },
) {
  const now = Date.now();
  await db.execute(
    `INSERT INTO integration_drafts
       (id, workspace_id, session_id, provider, verb, target_json, body, status, created_at, updated_at)
     VALUES (?, ?, ?, 'slack', ?, ?, ?, ?, ?, ?)`,
    [
      params.id,
      workspaceId,
      sessionId,
      params.verb ?? 'reply',
      JSON.stringify(params.target),
      params.body ?? 'ready to send',
      params.status ?? 'pending',
      now,
      now,
    ],
  );
}

describe('integration_drafts queries', () => {
  it('lists only pending drafts for the given channel and thread', async () => {
    const db = await seed();
    await insertDraft(db, { id: 'd1', target: { channelId: 'C1', threadTs: '111.1' } });
    await insertDraft(db, { id: 'd2', target: { channelId: 'C2', threadTs: '111.1' } });
    await insertDraft(db, {
      id: 'd3',
      target: { channelId: 'C1', threadTs: '111.1' },
      status: 'sent',
    });

    const drafts = await listOpenSlackDrafts({
      db,
      workspaceId,
      channelId: 'C1',
      threadTs: '111.1',
    });

    expect(drafts).toHaveLength(1);
    expect(drafts[0]!.id).toBe('d1');
    expect(drafts[0]!.target).toEqual({ channelId: 'C1', threadTs: '111.1' });
    expect(drafts[0]!.status).toBe('pending');
  });

  it('lists all pending drafts across a workspace, oldest first', async () => {
    const db = await seed();
    await insertDraft(db, { id: 'first', target: { channelId: 'C1', threadTs: '1' } });
    await insertDraft(db, { id: 'second', target: { channelId: 'C2', messageTs: '2' } });

    const drafts = await listPendingIntegrationDraftsForWorkspace({ db, workspaceId });

    expect(drafts.map((draft) => draft.id)).toEqual(['first', 'second']);
  });

  it('lists only pending drafts for the given session, oldest first', async () => {
    const db = await seed();
    const otherSessionId = 's2' as SessionId;
    const now = Date.now();
    await db.execute(
      `INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)`,
      [otherSessionId, workspaceId, 'goal', 'idle', now, now],
    );
    await insertDraft(db, { id: 'first', target: { channelId: 'C1', threadTs: '1' } });
    await insertDraft(db, { id: 'second', target: { channelId: 'C2', threadTs: '2' } });
    await insertDraft(db, {
      id: 'third',
      target: { channelId: 'C1', threadTs: '1' },
      status: 'sent',
    });
    await db.execute(`UPDATE integration_drafts SET session_id = ? WHERE id = 'second'`, [
      otherSessionId,
    ]);

    const drafts = await listOpenSlackDraftsForSession({ db, sessionId });

    expect(drafts.map((draft) => draft.id)).toEqual(['first']);
  });
});

describe('the press on a Slack draft', () => {
  const SINCE = '1700000000.000100';
  const target = { channelId: 'C1', threadTs: '1' };
  const openIds = async (db: Awaited<ReturnType<typeof seed>>) =>
    (await listOpenSlackDraftsForSession({ db, sessionId })).map(({ id }) => id);

  const seedClaimed = async () => {
    const db = await seed();
    await insertDraft(db, { id: 'd1', target });
    const claimedAt = await claimIntegrationDraft({ db, id: 'd1', body: 'edited', sinceTs: SINCE });
    if (claimedAt === null) {
      throw new Error('the first claim must win');
    }
    return { db, claimedAt };
  };

  it('gives the draft to one press only, and hides it while it is on its way', async () => {
    const { db } = await seedClaimed();

    expect(await claimIntegrationDraft({ db, id: 'd1', body: 'other', sinceTs: SINCE })).toBeNull();

    expect(await openIds(db)).toEqual([]);
    const [draft] = await listUnsettledSlackDrafts({ db });
    expect(draft).toMatchObject({
      id: 'd1',
      body: 'edited',
      target: { ...target, sinceTs: SINCE },
    });
  });

  it('comes back as it was typed when Slack said no', async () => {
    const { db, claimedAt } = await seedClaimed();

    expect(await settleIntegrationDraft({ db, id: 'd1', claimedAt, ending: 'refused' })).toBe(true);

    const [draft] = await listOpenSlackDraftsForSession({ db, sessionId });
    expect(draft).toMatchObject({ status: 'pending', body: 'edited', target, decidedAt: null });
    expect(await listUnsettledSlackDrafts({ db })).toEqual([]);
  });

  it('closes for good once it is sent', async () => {
    const { db, claimedAt } = await seedClaimed();

    expect(await settleIntegrationDraft({ db, id: 'd1', claimedAt, ending: 'sent' })).toBe(true);

    expect(await openIds(db)).toEqual([]);
    expect(await listUnsettledSlackDrafts({ db })).toEqual([]);
    expect(await settleIntegrationDraft({ db, id: 'd1', claimedAt, ending: 'sent' })).toBe(false);
  });

  it('stays open when nobody knows, and one more press takes it once', async () => {
    const { db, claimedAt } = await seedClaimed();
    await settleIntegrationDraft({ db, id: 'd1', claimedAt, ending: 'unknown' });
    const [draft] = await listOpenSlackDrafts({
      db,
      workspaceId,
      channelId: 'C1',
      threadTs: '1',
    });
    const seenAt = Date.parse(draft?.updatedAt ?? '');

    expect(draft).toMatchObject({ status: 'sent', target: { ...target, sinceTs: SINCE } });
    expect(await reclaimIntegrationDraft({ db, id: 'd1', seenAt })).not.toBeNull();
    expect(await reclaimIntegrationDraft({ db, id: 'd1', seenAt })).toBeNull();
  });

  it('ignores an ending that belongs to an older press', async () => {
    const { db, claimedAt } = await seedClaimed();
    const older = claimedAt - 1;

    expect(
      await settleIntegrationDraft({ db, id: 'd1', claimedAt: older, ending: 'refused' }),
    ).toBe(false);
    expect(
      await settleIntegrationDraft({ db, id: 'd1', claimedAt: older, ending: 'unknown' }),
    ).toBe(false);
  });

  it('never asks about a draft sent before the mark existed', async () => {
    const db = await seed();
    await insertDraft(db, { id: 'old', target, status: 'sent' });
    await db.execute(`UPDATE integration_drafts SET decided_at = updated_at WHERE id = 'old'`);

    expect(await openIds(db)).toEqual([]);
    expect(await listUnsettledSlackDrafts({ db })).toEqual([]);
  });

  it('discards what the person sees, never a draft on its way or one that changed', async () => {
    const { db, claimedAt } = await seedClaimed();
    expect(await discardIntegrationDraft({ db, id: 'd1', seenAt: claimedAt })).toBe(false);
    await settleIntegrationDraft({ db, id: 'd1', claimedAt, ending: 'unknown' });
    const [draft] = await listOpenSlackDraftsForSession({ db, sessionId });
    const seenAt = Date.parse(draft?.updatedAt ?? '');

    expect(await discardIntegrationDraft({ db, id: 'd1', seenAt: seenAt - 1 })).toBe(false);
    expect(await discardIntegrationDraft({ db, id: 'd1', seenAt })).toBe(true);
    expect(await openIds(db)).toEqual([]);
  });
});
