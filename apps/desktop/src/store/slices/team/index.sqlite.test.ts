vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { insertWorkspace, pressTeamMark } from '@goodboy/db';
import type { TeamPerson, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  nowAt,
  reachOf,
  reacted,
  said,
  threadOf,
  tsAt,
} from '../../../features/team/rows/testing/teamFixtures';
import type {
  TeamChannel,
  TeamReach,
  TeamSnapshot,
  TeamThreadFailure,
} from '../../../features/team/rows/teamSnapshot';
import {
  buildStoryWorkspace,
  emptyOverrides,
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
import { newThreadTurn } from '../../../features/team/work/newThreadTurn';
import { teamThreadKeyOf } from './teamThreadKeyOf';

const PERSON: TeamPerson = { source: 'slack', teamId: 'T1', userId: ME };
const CHANNEL = 'C1';
const HEAD = tsAt({ at: 0 });
const NOW = 500;
const NAMED = `<@${ME}> can you look?`;

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

type SnapshotParams = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly userId?: string;
  readonly threadFailures?: ReadonlyArray<TeamThreadFailure>;
  readonly reach?: Partial<TeamReach>;
};

const snapshotOf = ({
  channels,
  userId = ME,
  threadFailures = [],
  reach,
}: SnapshotParams): TeamSnapshot => ({
  teamId: 'T1',
  userId,
  channels,
  threadFailures,
  ...reachOf(reach),
});

const asked = said({ at: 0, by: ADA, text: NAMED });

const read = (channel: Partial<TeamChannel> = {}): TeamChannel =>
  channelOf({
    readAt: 1,
    repliesReadTo: tsAt({ at: 400 }),
    messages: [asked],
    ...channel,
  });

const store = () => useAppStore.getState();
const feed = () => store().teamFeeds[workspaceId];
const rowAt = (threadTs: string = HEAD) => feed()?.rows.find((row) => row.threadTs === threadTs);

const start = (channels: ReadonlyArray<TeamChannel>) =>
  store().startTeamFeed({ workspaceId, person: PERSON, snapshot: snapshotOf({ channels }) });

const apply = (channels: ReadonlyArray<TeamChannel>, channelId: string = CHANNEL) =>
  store().applySlackSnapshot({ workspaceId, channelId, snapshot: snapshotOf({ channels }) });

const marks = () =>
  rowsOf<{ kind: string; thread_ts: string; last_ts: string }>({
    sql: 'SELECT kind, thread_ts, last_ts FROM team_marks ORDER BY thread_ts, kind',
  });

const kinds = async () => (await marks()).map(({ kind }) => kind);

const thread = { channelId: CHANNEL, threadTs: HEAD };
const until = nowAt({ at: 90_000 });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: workspaceId, name: 'Harborline' }),
  });
  useAppStore.setState({ currentWorkspaceId: workspaceId });
});

afterEach(() => {
  vi.useRealTimers();
});

describe('what a read of Slack leaves behind', () => {
  it('starts a channel at its newest message, so a first read has a number and no dot', async () => {
    await start([
      read({
        messages: [
          said({ at: 0, by: ADA, text: NAMED, replyCount: 2, latestReply: 300 }),
          said({ at: 200, by: OMAR }),
        ],
      }),
    ]);

    expect(await rowsOf({ sql: 'SELECT start_ts, read_ts FROM team_channels' })).toEqual([
      { start_ts: tsAt({ at: 300 }), read_ts: tsAt({ at: 400 }) },
    ]);
    expect(feed()?.waiting).toEqual({ count: 1, hasNew: false });
  });

  it('keeps what I read in Slack, so the dot stays away after a restart', async () => {
    await start([read()]);
    const answer = said({ at: 450, by: OMAR, thread: 0 });
    const withAnswer = (lastRead?: number) => [
      read({
        repliesReadTo: tsAt({ at: 450 }),
        threads: [
          threadOf({ messages: [asked, answer], ...(lastRead !== undefined && { lastRead }) }),
        ],
      }),
    ];
    await apply(withAnswer());
    expect(rowAt()?.isNew).toBe(true);
    expect(await kinds()).not.toContain('seen');

    await apply(withAnswer(450));
    expect(rowAt()?.isNew).toBe(false);
    await apply(withAnswer());

    expect(rowAt()?.isNew).toBe(false);
  });

  it('holds why a thread was not read until the next snapshot says otherwise', async () => {
    const failure = { channelId: 'C9', threadTs: tsAt({ at: 3 }), kind: 'not_found' };
    await start([read()]);
    await store().applySlackSnapshot({
      workspaceId,
      channelId: CHANNEL,
      snapshot: snapshotOf({ channels: [], threadFailures: [failure] }),
    });
    expect(feed()?.threadFailures).toEqual([failure]);

    await store().tickTeam({ workspaceId, now: nowAt({ at: NOW }) });
    expect(feed()?.threadFailures).toEqual([failure]);

    await apply([read()]);
    expect(feed()?.threadFailures).toEqual([]);
  });

  it('starts no channel that was never read, and gives no number before the first pass is over', async () => {
    await start([
      read(),
      read({ channelId: 'C2', messages: [], isFirstPassOver: false, readAt: null }),
    ]);

    expect(await rowsOf({ sql: 'SELECT channel_id FROM team_channels' })).toEqual([
      { channel_id: CHANNEL },
    ]);
    expect(feed()?.waiting).toBeNull();

    await apply([
      read({
        channelId: 'C2',
        messages: [],
        isFirstPassOver: false,
        readAt: null,
        failure: 'http',
      }),
    ]);

    expect(feed()?.waiting).toEqual({ count: 1, hasNew: false });
  });

  it('keeps a first pass that was cut in the middle as not read', async () => {
    await start([read({ isFirstPassOver: false, repliesReadTo: null })]);

    expect(await rowsOf({ sql: 'SELECT start_ts, read_ts FROM team_channels' })).toEqual([
      { start_ts: HEAD, read_ts: '0' },
    ]);
    expect(await marks()).toEqual([]);
  });

  it('gives no number when Slack answered for no channel', async () => {
    await start([read({ isFirstPassOver: false, readAt: null, failure: 'auth', messages: [] })]);

    expect(feed()?.waiting).toBeNull();
  });

  it('keeps a note for a thread with a reason and drops it when the reason goes', async () => {
    await start([read()]);
    expect(await marks()).toEqual([{ kind: 'waiting', thread_ts: HEAD, last_ts: HEAD }]);

    await apply([
      read({
        revision: 2,
        threads: [threadOf({ messages: [asked, said({ at: 420, by: ME, thread: 0 })] })],
      }),
    ]);

    expect(await marks()).toEqual([{ kind: 'seen', thread_ts: HEAD, last_ts: tsAt({ at: 420 }) }]);
    expect(rowAt()?.place).toBe('channel');
  });

  it('drops an answer that is older than the one on screen', async () => {
    await start([read({ revision: 5 })]);
    await apply([read({ revision: 4, messages: [] })]);

    expect(rowAt()?.place).toBe('forYou');
  });

  it('ignores the answer for another person', async () => {
    await start([read()]);
    await store().applySlackSnapshot({
      workspaceId,
      channelId: CHANNEL,
      snapshot: snapshotOf({ userId: OMAR, channels: [read({ revision: 9, messages: [] })] }),
    });

    expect(rowAt()?.place).toBe('forYou');
  });

  it('keeps the rows that did not move, so only what changed is drawn again', async () => {
    await start([read()]);
    const before = feed()?.rows;

    await store().tickTeam({ workspaceId, now: nowAt({ at: NOW + 60 }) });

    expect(feed()?.rows).toBe(before);
  });
});

describe('the presses', () => {
  it('takes a row out of For you with Done, and Undo puts both marks back as they were', async () => {
    await start([read()]);
    await store().markTeamRow({ workspaceId, ...thread, kind: 'later', lastTs: HEAD, until });
    expect(rowAt()?.place).toBe('later');

    const done = await store().markTeamRow({ workspaceId, ...thread, kind: 'done', lastTs: HEAD });
    expect(rowAt()?.place).toBe('channel');
    expect(await kinds()).toEqual(['done', 'waiting']);
    if (!done.isOk) {
      throw new Error('done was not saved');
    }

    expect(await store().undoTeamMark({ workspaceId, press: done.value })).toBe(true);
    expect(rowAt()?.place).toBe('later');
    expect(await kinds()).toEqual(['later', 'waiting']);
  });

  it('keeps a mention that lands between the draw and the press', async () => {
    await start([read()]);
    await apply([
      read({
        revision: 2,
        threads: [
          threadOf({ messages: [asked, said({ at: 450, by: OMAR, text: NAMED, thread: 0 })] }),
        ],
      }),
    ]);

    await store().markTeamRow({ workspaceId, ...thread, kind: 'done', lastTs: HEAD });

    expect(rowAt()).toMatchObject({ place: 'forYou', reasonTs: tsAt({ at: 450 }) });
  });

  it('leaves the row where it is and says so when the press is not saved', async () => {
    await start([read()]);
    injectDbFault({ match: /team_marks/, message: 'disk full', skip: 1 });

    const result = await store().markTeamRow({
      workspaceId,
      ...thread,
      kind: 'done',
      lastTs: HEAD,
    });

    expect(result.isOk).toBe(false);
    expect(rowAt()?.place).toBe('forYou');
    expect(store().notifications.map(({ title }) => title)).toContain('Could not save');
  });

  it('keeps the dot and stays quiet when a read is not saved', async () => {
    await start([read()]);
    await apply([read({ revision: 2, messages: [asked, said({ at: 450, by: OMAR })] })]);
    const opened = tsAt({ at: 450 });
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    injectDbFault({ match: /team_marks/, message: 'disk full' });

    await store().seeTeamRow({
      workspaceId,
      channelId: CHANNEL,
      threadTs: opened,
      lastTs: opened,
    });
    expect(rowAt(opened)?.isNew).toBe(true);
    expect(store().notifications).toEqual([]);
    expect(warned).toHaveBeenCalledOnce();
    warned.mockRestore();

    await store().seeTeamRow({
      workspaceId,
      channelId: CHANNEL,
      threadTs: opened,
      lastTs: opened,
    });
    expect(rowAt(opened)?.isNew).toBe(false);
  });

  it('brings a Later back on the tick after its hour', async () => {
    await start([read()]);
    await store().markTeamRow({ workspaceId, ...thread, kind: 'later', lastTs: HEAD, until });

    await store().tickTeam({ workspaceId, now: until - 1 });
    expect(rowAt()?.place).toBe('later');

    await store().tickTeam({ workspaceId, now: until + 1 });
    expect(rowAt()).toMatchObject({ place: 'forYou', why: 'back' });
  });

  it('ends a due Later that was answered in Slack', async () => {
    await start([read()]);
    await store().markTeamRow({ workspaceId, ...thread, kind: 'later', lastTs: HEAD, until });
    vi.setSystemTime(until + 1);

    await apply([
      read({
        revision: 2,
        threads: [threadOf({ messages: [asked, said({ at: 460, by: ME, thread: 0 })] })],
      }),
    ]);

    expect(await kinds()).not.toContain('later');
    expect(rowAt()?.place).toBe('channel');
  });

  it('hears a press of another window', async () => {
    await start([read()]);
    await pressTeamMark({
      db: storySqlite(),
      person: PERSON,
      ...thread,
      kind: 'done',
      lastTs: HEAD,
      until: null,
      now: 1,
    });
    expect(rowAt()?.place).toBe('forYou');

    await store().loadTeamMarks({ workspaceId });

    expect(rowAt()?.place).toBe('channel');
  });

  it('is pressed once for one person in two workspaces', async () => {
    const other = nextWorkspaceId();
    const startOther = () =>
      store().startTeamFeed({
        workspaceId: other,
        person: PERSON,
        snapshot: snapshotOf({ channels: [read()] }),
      });
    const otherPlace = () => store().teamFeeds[other]?.rows[0]?.place;
    await start([read()]);
    await startOther();
    expect(otherPlace()).toBe('forYou');

    await store().markTeamRow({ workspaceId, ...thread, kind: 'done', lastTs: HEAD });
    await startOther();

    expect(otherPlace()).toBe('channel');
  });
});

describe('a reaction', () => {
  const press = { channelId: CHANNEL, threadTs: HEAD, messageTs: HEAD };
  const reactions = () =>
    feed()?.channels.find(({ channelId }) => channelId === CHANNEL)?.messages[0]?.reactions;

  it('looks pressed at once and moves the count after Slack answers', async () => {
    await start([read()]);
    let answer: () => void = () => undefined;
    stubStoryInvoke({
      slack_add_reaction: () =>
        new Promise<void>((resolve) => {
          answer = resolve;
        }),
    });

    const pressing = store().pressTeamReaction({
      workspaceId,
      ...press,
      name: 'tada',
      isOn: true,
    });
    await vi.waitFor(() => expect(Object.values(store().teamReactions)).toEqual([true]));
    expect(reactions()).toEqual([]);
    await vi.waitFor(() => {
      answer();
      expect(Object.values(store().teamReactions)).toEqual([]);
    });

    expect(await pressing).toBe(true);
    expect(reactions()).toEqual([{ name: 'tada', count: 1, users: [ME] }]);
    expect(rowAt()?.place).toBe('channel');
  });

  it('sends only the last press on one emoji', async () => {
    await start([read()]);
    const sent: Array<string> = [];
    stubStoryInvoke({
      slack_add_reaction: () => void sent.push('add'),
      slack_remove_reaction: () => void sent.push('remove'),
    });
    const toggle = (isOn: boolean) =>
      store().pressTeamReaction({ workspaceId, ...press, name: 'tada', isOn });

    await Promise.all([toggle(true), toggle(false), toggle(true)]);

    expect(sent).toEqual(['add']);
    expect(reactions()).toEqual([{ name: 'tada', count: 1, users: [ME] }]);
  });

  it.each([
    { isOn: true, command: 'slack_add_reaction', word: 'already_reacted', count: 1 },
    { isOn: false, command: 'slack_remove_reaction', word: 'no_reaction', count: 0 },
  ])('counts $word as done', async ({ isOn, command, word, count }) => {
    await start([
      read({
        messages: [{ ...asked, reactions: isOn ? [] : [reacted({ name: 'tada', by: ME })] }],
      }),
    ]);
    stubStoryInvoke({ [command]: () => Promise.reject({ kind: 'api', message: word }) });

    expect(await store().pressTeamReaction({ workspaceId, ...press, name: 'tada', isOn })).toBe(
      true,
    );
    expect(reactions()).toHaveLength(count);
  });

  it('goes back with a toast when Slack refuses', async () => {
    await start([read()]);
    stubStoryInvoke({
      slack_add_reaction: () => Promise.reject({ kind: 'api', message: 'invalid_name' }),
    });

    await store().pressTeamReaction({ workspaceId, ...press, name: 'ledger', isOn: true });

    expect(store().teamReactions).toEqual({});
    expect(reactions()).toEqual([]);
    expect(store().notifications.map(({ title }) => title)).toEqual(["Couldn't add the reaction"]);
  });

  it('ends a Later that is back, but not with eyes', async () => {
    await start([read()]);
    await store().markTeamRow({ workspaceId, ...thread, kind: 'later', lastTs: HEAD, until });
    vi.setSystemTime(until + 1);
    await store().loadTeamMarks({ workspaceId });
    stubStoryInvoke({ slack_add_reaction: undefined });

    await store().pressTeamReaction({ workspaceId, ...press, name: 'eyes', isOn: true });
    expect(rowAt()?.why).toBe('back');

    await store().pressTeamReaction({ workspaceId, ...press, name: 'tada', isOn: true });
    expect(await kinds()).not.toContain('later');
  });
});

describe('a reply I wrote', () => {
  const key = () => teamThreadKeyOf({ workspaceId, ...thread });
  const reply = () => store().teamReplies[key()];
  const write = (text: string) => store().writeTeamReply({ workspaceId, ...thread, text });
  const send = () => store().sendTeamReply({ workspaceId, ...thread });
  const posted = () => ({
    ts: tsAt({ at: 470 }),
    threadTs: HEAD,
    userId: ME,
    botId: null,
    text: 'On it.',
    subtype: null,
    reactions: [],
  });

  it('leaves the field and moves the row when Slack took it', async () => {
    await start([read()]);
    stubStoryInvoke({ slack_post_reply: posted });
    write('On it.');

    expect(await send()).toBe(true);

    expect(reply()).toBeUndefined();
    expect(rowAt()).toMatchObject({ place: 'channel', ownTs: tsAt({ at: 470 }), repliesCount: 1 });
  });

  it('keeps the text and the reason when Slack refused it', async () => {
    await start([read()]);
    stubStoryInvoke({
      slack_post_reply: () => Promise.reject({ kind: 'api', message: 'is_archived' }),
    });
    write('On it.');

    expect(await send()).toBe(false);

    expect(reply()).toMatchObject({
      text: 'On it.',
      step: 'refused',
      refusal: { text: 'This channel is archived.', fix: null, canSendAgain: false },
    });
  });

  it('looks in the thread when Slack did not answer, before it says so and before it sends again', async () => {
    await start([read()]);
    const asks: Array<string> = [];
    let isThere = false;
    stubStoryInvoke({
      slack_post_reply: () => {
        asks.push('post');
        return Promise.reject({ kind: 'timeout', message: 'too slow' });
      },
      slack_has_reply: () => {
        asks.push('look');
        return isThere;
      },
    });
    write('On it.');

    expect(await send()).toBe(false);
    expect(asks).toEqual(['post', 'look']);
    expect(reply()).toMatchObject({ step: 'unsure', text: 'On it.', sinceTs: HEAD });

    isThere = true;
    expect(await send()).toBe(true);
    expect(asks).toEqual(['post', 'look', 'look']);
    expect(reply()).toBeUndefined();
  });

  it('looks for a reply that something else refused, because Slack may have it', async () => {
    await start([read()]);
    stubStoryInvoke({
      slack_post_reply: () => Promise.reject({ kind: 'blocked', message: '403' }),
      slack_has_reply: () => false,
    });
    write('On it.');

    expect(await send()).toBe(false);

    expect(reply()).toMatchObject({
      step: 'unsure',
      refusal: { text: "Slack didn't answer this itself. It may have been sent." },
    });
  });

  it('looks before every Send again, also after a no that came in between', async () => {
    await start([read()]);
    const asks: Array<string> = [];
    const answers = [
      { kind: 'timeout', message: 'too slow' },
      { kind: 'rate_limited', message: 'ratelimited' },
    ];
    let isThere = false;
    stubStoryInvoke({
      slack_post_reply: () => {
        asks.push('post');
        return Promise.reject(answers.shift());
      },
      slack_has_reply: () => {
        asks.push('look');
        return isThere;
      },
    });
    write('On it.');
    await send();
    await send();
    expect(reply()).toMatchObject({
      step: 'unsure',
      refusal: { text: 'Slack asks to wait a moment.' },
      sinceTs: HEAD,
    });

    isThere = true;
    expect(await send()).toBe(true);
    expect(asks).toEqual(['post', 'look', 'look', 'post', 'look']);
  });

  const lost = () => {
    const asks: Array<string> = [];
    stubStoryInvoke({
      slack_post_reply: () => {
        asks.push('post');
        return Promise.reject({ kind: 'timeout', message: 'too slow' });
      },
      slack_has_reply: () => {
        asks.push('look');
        return Promise.reject({ kind: 'http', message: 'offline' });
      },
    });
    return asks;
  };

  it('posts nothing when the look before Send again fails', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await start([read()]);
    const asks = lost();
    write('On it.');
    await send();

    expect(await send()).toBe(false);

    expect(asks).toEqual(['post', 'look', 'look']);
    expect(reply()).toMatchObject({ step: 'unsure', text: 'On it.', sinceTs: HEAD });
    warned.mockRestore();
  });

  it('still looks first when the text was touched after a send nobody answered', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await start([read()]);
    const asks = lost();
    write('On it.');
    await send();
    write('On it');
    write('On it.');

    expect(await send()).toBe(false);

    expect(asks).toEqual(['post', 'look', 'look']);
    warned.mockRestore();
  });

  it('still looks first when the field was emptied after a send nobody answered', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await start([read()]);
    const asks = lost();
    write('On it.');
    await send();
    write('');
    expect(reply()).toMatchObject({ step: 'unsure', text: '', sinceTs: HEAD });
    write('On it.');

    expect(await send()).toBe(false);

    expect(asks).toEqual(['post', 'look', 'look']);
    warned.mockRestore();
  });

  it('forgets a send nobody answered when I press Discard', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await start([read()]);
    lost();
    write('On it.');
    await send();

    store().writeTeamReply({ workspaceId, ...thread, text: null });

    expect(reply()).toBeUndefined();
    warned.mockRestore();
  });

  it('does not bring back a reply that was dropped while it was on its way', async () => {
    await start([read()]);
    let answer: () => void = () => undefined;
    const wait = new Promise<void>((resolve) => {
      answer = resolve;
    });
    stubStoryInvoke({
      slack_post_reply: async () => {
        await wait;
        throw Object.assign(new Error('is_archived'), { kind: 'api' });
      },
    });
    write('On it.');

    const sent = send();
    await store().disconnectIntegration({ workspaceId, provider: 'slack' });
    answer();

    expect(await sent).toBe(false);
    expect(store().teamReplies).toEqual({});
  });

  it('moves its own row when I left for another workspace while it was on its way', async () => {
    await start([read()]);
    const other = nextWorkspaceId();
    await store().startTeamFeed({
      workspaceId: other,
      person: PERSON,
      snapshot: snapshotOf({ channels: [read()] }),
    });
    const before = store().teamFeeds[other];
    let answer: () => void = () => undefined;
    const wait = new Promise<void>((resolve) => {
      answer = resolve;
    });
    stubStoryInvoke({ slack_post_reply: () => wait.then(posted) });
    write('On it.');

    const sent = send();
    useAppStore.setState({ currentWorkspaceId: other });
    answer();

    expect(await sent).toBe(true);
    expect(rowAt()).toMatchObject({ place: 'channel', repliesCount: 1 });
    expect(store().teamFeeds[other]).toBe(before);
  });

  it('sends one reply for two presses', async () => {
    await start([read()]);
    let posts = 0;
    stubStoryInvoke({
      slack_post_reply: () => {
        posts += 1;
        return posted();
      },
    });
    write('On it.');

    await Promise.all([send(), send()]);

    expect(posts).toBe(1);
  });
});

describe('a reply an agent drafted', () => {
  const READ_BY = { providerId: 'anthropic', label: 'Claude' } as const;
  const key = () => teamThreadKeyOf({ workspaceId, ...thread });
  const reply = () => store().teamReplies[key()];
  const write = (text: string | null) => store().writeTeamReply({ workspaceId, ...thread, text });
  const undo = () => store().undoTeamDraft({ workspaceId, ...thread });
  const send = () => store().sendTeamReply({ workspaceId, ...thread });
  const land = (text: string, over = '') =>
    store().putTeamDraft({
      workspaceId,
      ...thread,
      text,
      over,
      readBy: READ_BY,
      sources: 'this thread',
      readToTs: HEAD,
      wayOffer: null,
    });
  const posts = () => {
    const texts: Array<unknown> = [];
    stubStoryInvoke({
      slack_post_reply: ({ text }: { readonly text: string }) => {
        texts.push(text);
        return {
          ts: tsAt({ at: 470 }),
          threadTs: HEAD,
          userId: ME,
          botId: null,
          text,
          subtype: null,
          reactions: [],
        };
      },
    });
    return texts;
  };

  it('is signed, also after I edited it, and my own words are not', async () => {
    await start([read()]);
    const texts = posts();

    await land('It is in review.');
    await send();
    await land('It is in review.');
    write('It is in review, Ada.');
    await send();
    write('On it.');
    await send();

    expect(texts).toEqual([
      'It is in review.\n\n_Written by Goodboy_',
      'It is in review, Ada.\n\n_Written by Goodboy_',
      'On it.',
    ]);
  });

  it('is not signed when Sign replies is off, nor once I emptied it and wrote my own', async () => {
    await start([read()]);
    const texts = posts();
    await land('It is in review.');
    write('');
    write('On it.');
    await send();
    useAppStore.setState({
      workspaceOverrides: { [workspaceId]: { ...emptyOverrides, attributionFooter: false } },
    });
    await land('It is in review.');
    await send();

    expect(texts).toEqual(['On it.', 'It is in review.']);
  });

  it('never goes out with a bracket left, whoever asks', async () => {
    await start([read()]);
    const texts = posts();
    await land('It lands [Thursday or Friday].');

    expect(await send()).toBe(false);
    expect(texts).toEqual([]);
    expect(reply()).toMatchObject({ step: 'writing', text: 'It lands [Thursday or Friday].' });

    write('It lands Thursday.');
    expect(await send()).toBe(true);
  });

  it('lets my own words keep their brackets', async () => {
    await start([read()]);
    const texts = posts();
    write('[LED-214] is mine.');

    expect(await send()).toBe(true);
    expect(texts).toEqual(['[LED-214] is mine.']);
  });

  it('gives my words back with Undo, one draft at a time', async () => {
    write('Half a line');
    await land('First draft.', 'Half a line');
    await land('Second draft.', 'First draft.');

    await undo();
    expect(reply()).toMatchObject({ text: 'First draft.' });
    await undo();
    expect(reply()).toMatchObject({ text: 'Half a line', draft: null });
    await undo();
    expect(reply()).toMatchObject({ text: 'Half a line' });
  });

  it('keeps my words for Undo when I empty the draft, and forgets them with Discard', async () => {
    write('Half a line');
    await land('A draft.', 'Half a line');
    write('');
    await undo();
    expect(reply()).toMatchObject({ text: 'Half a line', draft: null });

    await land('A draft.', 'Half a line');
    write(null);
    expect(reply()).toBeUndefined();
  });

  it('is left out when I typed meanwhile, or when the words are on their way', async () => {
    write('My own words');
    expect(await land('A draft.')).toBe(false);
    expect(reply()).toMatchObject({ text: 'My own words', draft: null });

    for (const step of ['sending', 'unsure'] as const) {
      useAppStore.setState({
        teamReplies: {
          [key()]: { text: 'My own words', step, refusal: null, sinceTs: HEAD, draft: null },
        },
      });
      expect(await land('A draft.', 'My own words')).toBe(false);
      expect(reply()).toMatchObject({ text: 'My own words', step });
    }
  });
});

describe('leaving Slack', () => {
  it('drops the feed, the replies and the failure of that workspace only', async () => {
    await start([read()]);
    const other = nextWorkspaceId();
    const kept = feed();
    if (kept === undefined) {
      throw new Error('no feed');
    }
    store().writeTeamReply({ workspaceId, ...thread, text: 'half a line' });
    store().putTeamAside({ workspaceId, ...thread, question: 'half a question' });
    store().beginTeamTurn({
      workspaceId,
      ...thread,
      turn: newThreadTurn({ id: 'asked', question: 'What do they want?' }),
    });
    await store().noteTeamFailure({ workspaceId, failure: 'away' });
    useAppStore.setState((state) => ({ teamFeeds: { ...state.teamFeeds, [other]: kept } }));

    await store().disconnectIntegration({ workspaceId, provider: 'slack' });

    expect(Object.keys(store().teamFeeds)).toEqual([other]);
    expect(store().teamReplies).toEqual({});
    expect(store().teamChats).toEqual({});
    expect(store().teamAsides).toEqual({});
    expect(store().teamFailures).toEqual({});
  });

  it('forgets how far a channel was read when it is no longer followed', async () => {
    await start([read()]);

    await store().leaveTeamChannels({ workspaceId, channelIds: [CHANNEL] });

    expect(await rowsOf({ sql: 'SELECT channel_id FROM team_channels' })).toEqual([]);
    expect(await marks()).toEqual([]);
  });
});
