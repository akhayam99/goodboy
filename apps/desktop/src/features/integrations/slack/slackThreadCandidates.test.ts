import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { IsoDateTime, SlackIntegrationConfig, WorkspaceId } from '@goodboy/types';
import type { SlackChannel, SlackMessage, SlackUser } from './client';

const h = vi.hoisted(() => ({
  channels: [] as ReadonlyArray<SlackChannel>,
  users: [] as ReadonlyArray<SlackUser>,
  headsByChannel: {} as Record<string, ReadonlyArray<SlackMessage>>,
  permalinkCalls: [] as ReadonlyArray<string>,
  permalinkFails: false,
}));

vi.mock('./client', () => ({
  slackListChannels: vi.fn(async () => h.channels),
  slackListUsers: vi.fn(async () => h.users),
  slackListThreadHeads: vi.fn(async ({ channelId }: { channelId: string }) => {
    return h.headsByChannel[channelId] ?? [];
  }),
  slackGetPermalink: vi.fn(
    async ({ channelId, messageTs }: { channelId: string; messageTs: string }) => {
      h.permalinkCalls = [...h.permalinkCalls, `${channelId}:${messageTs}`];
      if (h.permalinkFails) {
        throw new Error('missing_scope');
      }
      return `https://acme.slack.com/archives/${channelId}/p${messageTs.replace('.', '')}`;
    },
  ),
}));

const { slackThreadCandidates } = await import('./slackThreadCandidates');
const { fetchIssueCandidates } = await import('../fetchIssueCandidates');
const { parseIntegrationTaskUrl } =
  await import('../../session/components/SessionWorkspace/parts/IntegrationPane/parseIntegrationTaskUrl');

const WORKSPACE_ID = 'ws-1' as WorkspaceId;

type FollowingParams = {
  readonly ids: ReadonlyArray<string>;
};

const following = ({ ids }: FollowingParams): SlackIntegrationConfig => ({
  teamId: 'T1',
  teamName: 'Acme',
  userId: 'U9',
  followedChannels: ids.map((id) => ({ id, name: id })),
  hasSelectedChannels: true,
  includePrivate: false,
  agentPolicy: { readFollowed: 'allow', readOthers: 'off', reply: 'ask', react: 'ask' },
  signature: { agents: true, own: false, text: 'Written with Goodboy' },
});

const channel = (id: string, name: string): SlackChannel => ({
  id,
  name,
  isMember: true,
  kind: 'public',
  topic: null,
  memberCount: 3,
});

const head = (ts: string, text: string, latestReplyAt: string): SlackMessage => ({
  ts,
  threadTs: ts,
  userId: 'U1',
  botId: null,
  text,
  subtype: null,
  replyCount: 2,
  replyUserCount: 2,
  postedAt: latestReplyAt as IsoDateTime,
  latestReplyAt: latestReplyAt as IsoDateTime,
  latestReplyTs: null,
  lastRead: null,
  reactions: [],
});

beforeEach(() => {
  h.permalinkCalls = [];
  h.permalinkFails = false;
  h.users = [{ id: 'U1', name: 'ada', isBot: false, isDeleted: false, avatarUrl: null }];
  h.channels = [channel('C1', 'eng-alerts')];
  h.headsByChannel = {
    C1: [head('1723456789.123456', 'billing webhook fails on retry', '2026-08-05T09:00:00Z')],
  };
});

describe('slackThreadCandidates', () => {
  it('builds a candidate whose external id round trips with a pasted permalink', async () => {
    const [candidate] = await slackThreadCandidates({
      workspaceId: WORKSPACE_ID,
      config: following({ ids: h.channels.map((entry) => entry.id) }),
    });

    expect(candidate?.externalId).toBe('C1:1723456789.123456');
    expect(candidate?.identifier).toBe('#eng-alerts › billing webhook fails on retry');
    expect(candidate?.title).toBe('billing webhook fails on retry');
    expect(candidate?.branchSlug).toBe('billing-webhook-fails-on-retry');
    expect(candidate?.goal).toBe(
      'Slack thread in #eng-alerts\n\nada: billing webhook fails on retry',
    );

    const pasted = parseIntegrationTaskUrl({ provider: 'slack', rawUrl: candidate?.url ?? '' });

    expect(pasted?.externalId).toBe(candidate?.externalId);
  });

  it.each([
    ['as it is', (key: string) => `${key} opens payments-api`],
    ['in italics', (key: string) => `_${key}_ opens payments-api`],
    ['far in the line', (key: string) => `payments-api opens with the key ${key}`],
  ])('covers a key %s in every name the session takes from the thread', async (_, textOf) => {
    const key = `gho_${'a1B2'.repeat(9)}`;
    h.headsByChannel = { C1: [head('1723456789.123456', textOf(key), '2026-08-05T09:00:00Z')] };

    const [candidate] = await slackThreadCandidates({
      workspaceId: WORKSPACE_ID,
      config: following({ ids: ['C1'] }),
    });

    expect(JSON.stringify(candidate)).not.toMatch(/gho|a1b2/i);
    expect(candidate?.title).toContain('payments-api');
    expect(candidate?.branchSlug).toContain('payments-api');
  });

  it('keeps the candidate when the permalink call fails and leaves the url empty', async () => {
    h.permalinkFails = true;

    const [candidate] = await slackThreadCandidates({
      workspaceId: WORKSPACE_ID,
      config: following({ ids: h.channels.map((entry) => entry.id) }),
    });

    expect(candidate?.externalId).toBe('C1:1723456789.123456');
    expect(candidate?.url).toBe('');
  });

  it('returns at most twenty-five candidates', async () => {
    h.headsByChannel = {
      C1: Array.from({ length: 30 }, (_, index) =>
        head(`1723456789.0000${10 + index}`, `thread ${index}`, '2026-08-05T09:00:00Z'),
      ),
    };

    const candidates = await slackThreadCandidates({
      workspaceId: WORKSPACE_ID,
      config: following({ ids: ['C1'] }),
    });

    expect(candidates).toHaveLength(25);
    expect(h.permalinkCalls).toHaveLength(25);
  });

  it('reads every followed public channel, the last one too, and no other', async () => {
    h.channels = Array.from({ length: 20 }, (_, index) => channel(`C${index}`, `channel-${index}`));
    h.channels = [...h.channels, { ...channel('G1', 'payments-api'), kind: 'private' }];
    h.headsByChannel = Object.fromEntries(
      h.channels.map((entry) => [
        entry.id,
        [head('1723456789.000100', `thread of ${entry.id}`, '2026-08-05T09:00:00Z')],
      ]),
    );

    const candidates = await slackThreadCandidates({
      workspaceId: WORKSPACE_ID,
      config: following({ ids: ['C2', 'C19', 'G1'] }),
    });

    expect(candidates.map((candidate) => candidate.externalId)).toEqual([
      'C2:1723456789.000100',
      'C19:1723456789.000100',
    ]);
  });

  it('reads the first twelve channels while nobody chose any', async () => {
    h.channels = Array.from({ length: 20 }, (_, index) => channel(`C${index}`, `channel-${index}`));
    h.headsByChannel = Object.fromEntries(
      h.channels.map((entry) => [
        entry.id,
        [head('1723456789.000100', `thread of ${entry.id}`, '2026-08-05T09:00:00Z')],
      ]),
    );

    const candidates = await slackThreadCandidates({ workspaceId: WORKSPACE_ID, config: null });

    expect(candidates).toHaveLength(12);
  });
});

describe('fetchIssueCandidates for slack', () => {
  it('routes the slack provider to the thread candidates', async () => {
    const candidates = await fetchIssueCandidates({
      provider: 'slack',
      workspaceId: WORKSPACE_ID,
      rootPath: null,
      gitlabHost: null,
      jiraConfig: null,
      slackConfig: null,
    });

    expect(candidates.map((candidate) => candidate.externalId)).toEqual(['C1:1723456789.123456']);
    expect(candidates[0]?.provider).toBe('slack');
  });
});
