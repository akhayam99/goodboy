vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { insertWorkspace } from '@goodboy/db';
import type { SlackIntegrationConfig, TeamPerson, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { aSlackBinding } from '../../../features/integrations/slack/testing/aSlackBinding';
import { notificationBadgeOf } from '../../../features/notifications/notificationBadgeOf';
import { TEAM_TALK } from '../../../features/team/rows/TEAM_TALK';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  nowAt,
  reachOf,
  said,
  threadOf,
  tsAt,
} from '../../../features/team/rows/testing/teamFixtures';
import type { TeamChannel } from '../../../features/team/rows/teamSnapshot';
import {
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  STORE_IMPORT_TIMEOUT_MS,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const PERSON: TeamPerson = { source: 'slack', teamId: 'T1', userId: ME };
const PEOPLE = [ME, ADA, OMAR].map((id) => ({
  id,
  name: id === ADA ? 'Nora Vale' : 'Sam Keller',
  isBot: false,
  isDeleted: false,
  avatarUrl: null,
}));
const NOW = 500;
const SECRET = 'the refund code is 4711';
const quiet = said({ at: 0, by: OMAR, text: 'deploy is out' });

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

type AskParams = {
  readonly at: number;
  readonly by?: string;
  readonly text?: string;
  readonly thread?: number;
};

const ask = ({ at, by = ADA, text = `<@${ME}> ${SECRET}`, thread }: AskParams) =>
  said({ at, by, text, ...(thread !== undefined && { thread }) });

const read = (channel: Partial<TeamChannel> = {}): TeamChannel =>
  channelOf({ readAt: 1, repliesReadTo: tsAt({ at: 400 }), messages: [quiet], ...channel });

const store = () => useAppStore.getState();

type ConnectParams = {
  readonly id: WorkspaceId;
  readonly config?: Partial<SlackIntegrationConfig>;
};

const connect = ({ id, config }: ConnectParams) =>
  useAppStore.setState((state) => ({
    slackUsers: { ...state.slackUsers, [id]: PEOPLE },
    workspaceIntegrations: {
      ...state.workspaceIntegrations,
      [id]: [
        aSlackBinding({
          workspaceId: id,
          config: {
            followedChannels: [{ id: 'C1', name: 'payments-api' }],
            isToldWhenNamed: true,
            ...config,
          },
        }),
      ],
    },
  }));

const snapshotOf = (channels: ReadonlyArray<TeamChannel>) => ({
  teamId: 'T1',
  userId: ME,
  threadFailures: [],
  ...reachOf(),
  channels,
});

const start = (channels: ReadonlyArray<TeamChannel>, id: WorkspaceId = workspaceId) =>
  store().startTeamFeed({ workspaceId: id, person: PERSON, snapshot: snapshotOf(channels) });

const apply = (channel: TeamChannel, id: WorkspaceId = workspaceId) =>
  store().applySlackSnapshot({
    workspaceId: id,
    channelId: channel.channelId,
    snapshot: snapshotOf([channel]),
  });

const lines = () =>
  rowsOf<{ title: string; body: string; read: number; workspace_id: string }>({
    sql: "SELECT title, body, read, workspace_id FROM notifications WHERE kind = 'team' ORDER BY ts",
  });

const bell = () =>
  notificationBadgeOf({ buckets: store().notificationCounts, isWorkspaceScoped: true });

const newWorkspace = async (name: string): Promise<WorkspaceId> => {
  const id = nextWorkspaceId();
  await insertWorkspace({
    db: storySqlite(),
    workspace: { ...buildStoryWorkspace({ id, name }), slug: name.toLowerCase() },
  });
  return id;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  await resetStoryStore();
  stubStoryInvoke({});
  await openStorySqlite();
  workspaceId = await newWorkspace('Harborline');
  useAppStore.setState({ currentWorkspaceId: workspaceId });
  connect({ id: workspaceId });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('who named me, in the bell', () => {
  it('says who and where, never the words, and lights the bell', async () => {
    await start([read()]);
    await apply(read({ revision: 2, messages: [ask({ at: 450 }), quiet] }));

    expect(await lines()).toEqual([
      { title: 'Nora Vale named you', body: '#payments-api', read: 0, workspace_id: workspaceId },
    ]);
    expect(bell()).toBe(1);
    const stored = await rowsOf({ sql: 'SELECT * FROM notifications' });
    expect(JSON.stringify(stored)).not.toContain('4711');
    const marks = await rowsOf({ sql: 'SELECT * FROM team_marks' });
    expect(JSON.stringify(marks)).not.toContain('4711');
  });

  it('keeps one line for two mentions in one thread', async () => {
    const first = ask({ at: 450 });
    const second = ask({ at: 460, by: OMAR, thread: 450 });
    await start([read()]);
    await apply(read({ revision: 2, messages: [first, quiet] }));
    await apply(
      read({
        revision: 3,
        messages: [{ ...first, replyCount: 1, latestReplyTs: second.ts }, quiet],
        threads: [threadOf({ messages: [first, second] })],
      }),
    );

    expect((await lines()).map(({ title }) => title)).toEqual(['Sam Keller named you']);
    expect(bell()).toBe(1);
  });

  it('puts the newest of many mentions on top', async () => {
    const asked = [410, 420, 430].map((at) => ask({ at }));
    await start([read()]);
    await apply(read({ revision: 2, messages: [...[...asked].reverse(), quiet] }));

    const told = store().notifications.map(({ action }) =>
      action?.kind === 'open-team-thread' ? action.reasonTs : null,
    );
    expect(told).toEqual([430, 420, 410].map((at) => tsAt({ at })));
  });

  it('gives two workspaces on one Slack a line each', async () => {
    const other = await newWorkspace('Northwind');
    connect({ id: other });
    const named = read({ revision: 2, messages: [ask({ at: 450 }), quiet] });
    await start([read()]);
    await start([read()], other);
    await apply(named);
    await apply(named, other);

    expect((await lines()).map((line) => line.workspace_id).sort()).toEqual(
      [workspaceId, other].sort(),
    );
  });

  it('goes out when the thread is opened here, and when I read it in Slack', async () => {
    const asked = ask({ at: 450 });
    const later = ask({ at: 470, by: OMAR });
    await start([read()]);
    await apply(read({ revision: 2, messages: [later, asked, quiet] }));
    expect(bell()).toBe(2);

    await store().seeTeamRow({
      workspaceId,
      channelId: 'C1',
      threadTs: asked.ts,
      lastTs: asked.ts,
    });
    expect(bell()).toBe(1);

    await apply(read({ revision: 3, messages: [later, asked, quiet], lastReadTs: later.ts }));
    expect(bell()).toBe(0);
    expect(await lines()).toHaveLength(2);
  });

  it('counts what I did not open, while Team counts who still waits', async () => {
    const asked = ask({ at: 450 });
    const teamCount = () => store().teamFeeds[workspaceId]?.waiting?.count;
    await start([read()]);
    await apply(read({ revision: 2, messages: [asked, quiet] }));
    expect([bell(), teamCount()]).toEqual([1, 1]);

    await store().seeTeamRow({
      workspaceId,
      channelId: 'C1',
      threadTs: asked.ts,
      lastTs: asked.ts,
    });
    expect([bell(), teamCount()]).toEqual([0, 1]);

    const answer = said({ at: 480, by: ME, text: 'done', thread: 450 });
    await apply(
      read({
        revision: 3,
        messages: [{ ...asked, replyCount: 1, latestReplyTs: answer.ts }, quiet],
        threads: [threadOf({ messages: [asked, answer] })],
      }),
    );
    expect([bell(), teamCount()]).toEqual([0, 0]);
  });

  it('tells nothing of what was there at the first read', async () => {
    await start([read({ messages: [ask({ at: 10 })] })]);

    expect(store().teamFeeds[workspaceId]?.waiting).toEqual({ count: 1, hasNew: false });
    expect(await lines()).toEqual([]);
  });

  it('does not come back after it was deleted', async () => {
    const named = { messages: [ask({ at: 450 }), quiet] };
    await start([read()]);
    await apply(read({ revision: 2, ...named }));
    await store().dismissNotification(store().notifications[0]?.id ?? '');
    await apply(read({ revision: 3, ...named }));

    expect(await lines()).toEqual([]);
  });

  it('is told at the next read when the line was not saved, also from another channel', async () => {
    const other = read({ channelId: 'C2', name: 'ledger-core' });
    await start([read(), other]);
    injectDbFault({ match: /INSERT INTO notifications/, message: 'disk full' });
    await apply(read({ revision: 2, messages: [ask({ at: 450 }), quiet] }));
    expect(await lines()).toEqual([]);

    await apply({ ...other, revision: 3 });
    expect((await lines()).map(({ title }) => title)).toEqual(['Nora Vale named you']);

    await apply({ ...other, revision: 4 });
    expect(await lines()).toHaveLength(1);
    expect(bell()).toBe(1);
  });

  it('goes out when I leave its channel, while its row is still on the page', async () => {
    await start([read()]);
    await apply(read({ revision: 2, messages: [ask({ at: 450 }), quiet] }));
    await store().leaveTeamChannels({ workspaceId, channelIds: ['C1'] });

    expect(store().teamFeeds[workspaceId]?.waiting?.count).toBe(1);
    expect((await lines()).map((line) => line.read)).toEqual([1]);
    expect(bell()).toBe(0);
  });

  it('says nothing with the switch off, and an old key has it off', async () => {
    connect({ id: workspaceId, config: { isToldWhenNamed: undefined } });
    await start([read()]);
    await apply(read({ revision: 2, messages: [ask({ at: 450 }), quiet] }));

    expect(await lines()).toEqual([]);
    expect(store().teamFeeds[workspaceId]?.waiting).toEqual({ count: 1, hasNew: true });
  });

  it('puts every line out when Slack is disconnected', async () => {
    await start([read()]);
    await apply(read({ revision: 2, messages: [ask({ at: 450 }), quiet] }));
    await store().disconnectIntegration({ workspaceId, provider: 'slack' });

    expect((await lines()).map((line) => line.read)).toEqual([1]);
    expect(bell()).toBe(0);
  });

  it('names the person of a direct message and no channel', async () => {
    const talk = read({ channelId: 'D1', name: '', kind: 'direct', withUserIds: [OMAR] });
    await start([talk]);
    await apply({
      ...talk,
      revision: 2,
      messages: [ask({ at: 450, by: OMAR, text: SECRET }), quiet],
    });

    expect(await lines()).toMatchObject([
      { title: 'Sam Keller wrote to you', body: 'Direct message' },
    ]);
  });
});

describe('named in a channel I do not follow', () => {
  const found = (channel: Partial<TeamChannel> = {}) => {
    const asked = ask({ at: 450 });
    return read({
      channelId: 'C9',
      name: 'ops-alerts',
      isFound: true,
      messages: [],
      threads: [threadOf({ messages: [asked] })],
      ...channel,
    });
  };

  it('tells once, starts no channel, and goes when the reader lets it go', async () => {
    await start([read()]);
    await apply(found());
    await apply(found({ revision: 2 }));

    expect(await lines()).toMatchObject([{ title: 'Nora Vale named you', body: '#ops-alerts' }]);
    expect(await rowsOf({ sql: 'SELECT channel_id FROM team_channels' })).toEqual([
      { channel_id: 'C1' },
    ]);

    await store().applySlackSnapshot({
      workspaceId,
      channelId: 'C9',
      snapshot: snapshotOf([]),
    });
    expect(store().teamFeeds[workspaceId]?.channels.map(({ channelId }) => channelId)).toEqual([
      'C1',
    ]);
    expect((await lines()).map((line) => line.read)).toEqual([1]);
    expect(bell()).toBe(0);
  });

  it('keeps the bell lit while another thread of the channel goes', async () => {
    const [asked, other] = [ask({ at: 450 }), ask({ at: 460, by: OMAR })];
    const threads = [asked, other].map((message) => threadOf({ messages: [message] }));
    await start([read()]);
    await apply(found({ threads }));
    expect(bell()).toBe(2);

    await apply(found({ revision: 2, threads: threads.slice(1) }));
    expect(bell()).toBe(1);
  });

  it('keeps the bell lit when I follow its channel, before that is read', async () => {
    await start([read()]);
    await apply(found());
    await apply(
      found({ revision: 2, isFound: false, threads: [], readAt: null, isFirstPassOver: false }),
    );

    expect(bell()).toBe(1);
  });

  it('is not taken away by an answer older than the one on screen', async () => {
    await start([read()]);
    await apply(found({ revision: 5 }));
    await apply(found({ revision: 4, threads: [] }));

    expect(store().teamFeeds[workspaceId]?.rows.map(({ channelId }) => channelId)).toContain('C9');
    expect(bell()).toBe(1);
  });
});

describe('a reply in a direct message', () => {
  it('stays with the others, outside any thread', async () => {
    await start([read({ channelId: 'D1', kind: 'direct', withUserIds: [ADA], messages: [quiet] })]);
    stubStoryInvoke({
      slack_post_reply: () => ({ ...said({ at: 480, by: ME, text: 'on it' }), botId: null }),
    });
    const talkKey = { workspaceId, channelId: 'D1', threadTs: TEAM_TALK };
    store().writeTeamReply({ ...talkKey, text: 'on it' });
    expect(await store().sendTeamReply(talkKey)).toBe(true);

    const [talk] = store().teamFeeds[workspaceId]?.channels ?? [];
    expect(talk?.messages.map(({ text }) => text)).toContain('on it');
    expect(talk?.threads).toEqual([]);
  });
});
