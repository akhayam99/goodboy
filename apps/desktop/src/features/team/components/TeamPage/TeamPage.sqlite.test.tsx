// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../../shared/lib/db', async () =>
  (await import('../../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('../../../open/openLinkOrThrow', () => ({ openLinkOrThrow: vi.fn(async () => undefined) }));

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace, upsertIntegrationCredential } from '@goodboy/db';
import type { SlackIntegrationConfig, TeamThreadKey, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamFeed } from '../../../../app/components/TeamFeed';
import { UndoToastBridge } from '../../../../app/components/UndoToastBridge';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { deferred } from '../../../integrations/testing/deferred';
import { openLinkOrThrow } from '../../../open/openLinkOrThrow';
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
} from '../../rows/testing/teamFixtures';
import type {
  TeamChannel,
  TeamMessage,
  TeamReach,
  TeamThreadFailure,
} from '../../rows/teamSnapshot';
import { TeamPage } from './index';

const WAIT = { timeout: 10_000 };
const NOW = 7_200;
const PERSON = { teamId: 'T1', userId: ME };
const PEOPLE = [
  { id: ME, name: 'Robin', isBot: false, isDeleted: false, avatarUrl: null },
  { id: ADA, name: 'Ada', isBot: false, isDeleted: false, avatarUrl: null },
  { id: OMAR, name: 'Omar', isBot: false, isDeleted: false, avatarUrl: null },
];
const MENTION = `<@${ME}> can you look at the refund?`;
const REFUSED = { kind: 'api', message: 'not_in_channel' };

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

type ChannelParams = Partial<TeamChannel> & {
  readonly messages?: ReadonlyArray<TeamMessage>;
};

const readChannel = (channel: ChannelParams = {}): TeamChannel =>
  channelOf({ readAt: nowAt({ at: NOW }), repliesReadTo: tsAt({ at: NOW }), ...channel });

const mention = said({ at: 100, by: ADA, text: MENTION });
const second = said({ at: 90, by: OMAR, text: `<@${ME}> is the export safe?` });
const third = said({ at: 80, by: ADA, text: `<@${ME}> who owns ledger-core?` });
const chatter = said({ at: 60, by: OMAR, text: 'deploy is out' });

type Handlers = Readonly<Record<string, (args: unknown) => unknown>>;

type StubParams = {
  readonly channels: ReadonlyArray<TeamChannel>;
  readonly threadFailures?: ReadonlyArray<TeamThreadFailure>;
  readonly reach?: Partial<TeamReach>;
  readonly handlers?: Handlers;
};

const stubSlack = ({ channels, threadFailures = [], reach, handlers = {} }: StubParams) =>
  stubStoryInvoke({
    slack_reader_watch: () => PERSON,
    slack_reader_open_thread: () => undefined,
    slack_snapshot: () => ({ ...PERSON, ...reachOf(reach), channels, threadFailures }),
    slack_list_users: () => PEOPLE,
    slack_list_channels: () => [],
    slack_get_permalink: () => 'https://harborline.slack.com/archives/C1/p1',
    ...handlers,
  });

type DrawParams = StubParams & {
  readonly asked?: TeamThreadKey | null;
  readonly config?: Partial<SlackIntegrationConfig>;
};

const draw = ({ asked = null, config, ...stub }: DrawParams) => {
  stubSlack(stub);
  useAppStore.setState({
    workspaceIntegrations: {
      [workspaceId]: [
        aSlackBinding({
          workspaceId,
          config: {
            followedChannels: stub.channels.map(({ channelId: id, name }) => ({ id, name })),
            ...config,
          },
        }),
      ],
    },
  });
  return render(
    <ToastProvider>
      <UndoToastBridge />
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={asked} />
    </ToastProvider>,
  );
};

const forYou = async () => within(await screen.findByRole('region', { name: 'For you' }, WAIT));
const openRow = async (name: RegExp) =>
  fireEvent.click(await screen.findByRole('button', { name }, WAIT));
const press = (key: string, target: Element = document.body) =>
  fireEvent.keyDown(target, { key, code: `Key${key.toUpperCase()}` });
const reader = () => screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);
const threads = () =>
  readChannel({
    messages: [mention, second, third, chatter],
    threads: [mention, second, third, chatter].map((message) => threadOf({ messages: [message] })),
  });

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
  cleanup();
  vi.useRealTimers();
});

describe('Team before there is something to read', () => {
  it('offers to connect Slack', async () => {
    stubSlack({ channels: [] });
    useAppStore.setState({ workspaceIntegrations: { [workspaceId]: [] } });
    render(<TeamPage workspaceId={workspaceId} asked={null} />);

    screen.getByRole('heading', { name: 'Connect your Slack' });
    screen.getByRole('button', { name: 'Connect Slack' });
  });

  it('says nothing about a connection it has not read yet', () => {
    useAppStore.setState({ workspaceIntegrations: {} });
    render(<TeamPage workspaceId={workspaceId} asked={null} />);

    expect(screen.queryByRole('button', { name: 'Connect Slack' })).toBeNull();
    screen.getByLabelText('Reading your channels');
  });

  it('asks for channels when none is followed', async () => {
    draw({ channels: [] });

    await screen.findByRole('heading', { name: 'Pick the channels you want to read' }, WAIT);
    expect(screen.queryByRole('region', { name: 'For you' })).toBeNull();
  });

  it('shows my direct messages when I chose to follow no channel', async () => {
    const talk = readChannel({
      channelId: 'D1',
      name: '',
      kind: 'direct',
      withUserIds: [ADA],
      messages: [said({ at: 100, by: ADA, text: 'any news?' })],
    });
    draw({ channels: [talk], config: { followedChannels: [], isToldWhenNamed: true } });

    (await forYou()).getByText('any news?');
    expect(
      screen.queryByRole('heading', { name: 'Pick the channels you want to read' }),
    ).toBeNull();
  });

  it('counts the channels it has read and never says that nobody waits', async () => {
    const channels = Array.from({ length: 50 }, (_, index) =>
      readChannel({
        channelId: `C${index}`,
        name: `team-${index}`,
        isFirstPassOver: index < 12,
        readAt: index < 12 ? nowAt({ at: NOW }) : null,
      }),
    );
    draw({ channels });

    await screen.findByText('Reading 12 of 50', undefined, WAIT);
    expect(screen.queryByText('No open mentions or answers in recent threads.')).toBeNull();
  });
});

describe('Team at rest', () => {
  it('says that no recent thread waits once all is read', async () => {
    draw({ channels: [readChannel({ messages: [chatter] })] });

    await screen.findByText('No open mentions or answers in recent threads.', undefined, WAIT);
    screen.getByRole('button', { name: 'Open Omar: deploy is out' });
    screen.getByText('Your key reads public channels only.');
  });

  it.each([1, 12, 50])('draws %i channels, each busy one with three threads', async (count) => {
    const busy = Math.min(count, 10);
    const channels = Array.from({ length: count }, (_, index) =>
      readChannel({
        channelId: `C${index}`,
        name: `team-${index}`,
        messages:
          index < busy
            ? Array.from({ length: index === 0 ? 20 : 2 }, (_unused, at) =>
                said({ at: 1_000 + index * 100 + at, by: ADA, text: `note ${index}-${at}` }),
              )
            : [],
      }),
    );
    draw({ channels });

    const first = within(await screen.findByRole('group', { name: '#team-0' }, WAIT));
    expect(first.getAllByRole('listitem')).toHaveLength(3);
    first.getByRole('button', { name: '17 more in #team-0' });
    expect(screen.getAllByRole('group', { name: /^#team-/ })).toHaveLength(busy);
    const quiet = count - busy;
    expect(screen.queryByRole('button', { name: /quiet channel/ })?.textContent ?? '').toBe(
      quiet === 0 ? '' : `${quiet} quiet channels`,
    );
  });

  it('counts what waits and draws no dot when all is read', async () => {
    draw({ channels: [readChannel({ messages: [mention, chatter] })] });

    const zone = await forYou();
    zone.getByRole('button', { name: /^Open Ada in #payments-api/ });
    zone.getByText('1');
    expect(screen.queryByRole('img', { name: 'New' })).toBeNull();
    expect(screen.queryByLabelText('New')).toBeNull();
  });

  it('draws a channel of robots last and calls nobody', async () => {
    const builds = Array.from({ length: 23 }, (_, at) =>
      said({ at: 5_000 + at, by: null, text: `build ${at} passed` }),
    );
    draw({
      channels: [
        readChannel({ channelId: 'C2', name: 'builds', messages: builds }),
        readChannel({ messages: [chatter] }),
      ],
    });

    await screen.findByText('No open mentions or answers in recent threads.', undefined, WAIT);
    expect(
      screen.getAllByRole('group', { name: /^#/ }).map((group) => group.getAttribute('aria-label')),
    ).toEqual(['#payments-api', '#builds']);
    screen.getByRole('button', { name: '20 more in #builds' });
  });

  it('keeps the rows of a channel that was not read and offers Retry', async () => {
    const watched = vi.fn(() => PERSON);
    draw({
      channels: [readChannel({ messages: [chatter], failure: 'network' })],
      handlers: { slack_reader_watch: watched },
    });

    const channel = within(await screen.findByRole('group', { name: '#payments-api' }, WAIT));
    channel.getByText(/^Not updated since/);
    channel.getByRole('button', { name: 'Open Omar: deploy is out' });
    fireEvent.click(channel.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(watched).toHaveBeenCalledTimes(2), WAIT);
  });

  it('asks to connect again when Slack refuses the key', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    draw({
      channels: [readChannel()],
      handlers: {
        slack_reader_watch: (args) => {
          if (
            typeof args === 'object' &&
            args !== null &&
            Reflect.get(args, 'workspaceId') === null
          ) {
            return null;
          }
          throw { kind: 'auth', message: 'invalid_auth' };
        },
      },
    });

    const alert = await screen.findByRole('alert', undefined, WAIT);
    within(alert).getByText('Slack asks you to connect again');
    within(alert).getByRole('button', { name: 'Connect' });
    warn.mockRestore();
  });

  it('asks to connect again when a channel I left did not fail with the others', async () => {
    draw({
      channels: [
        readChannel({ failure: 'auth' }),
        readChannel({ channelId: 'C2', name: 'notify-relay' }),
      ],
      config: { followedChannels: [{ id: 'C1', name: 'payments-api' }] },
    });

    await screen.findByText('Slack asks you to connect again', undefined, WAIT);
  });

  it('asks for the names again when Slack did not give them', async () => {
    let isAnswering = false;
    draw({
      channels: [threads()],
      handlers: {
        slack_list_users: () => {
          if (!isAnswering) {
            throw { kind: 'http', message: 'no answer' };
          }
          return PEOPLE;
        },
      },
    });
    await screen.findAllByRole('button', { name: /^Open Someone in #payments-api/ }, WAIT);

    isAnswering = true;
    document.dispatchEvent(new Event('visibilitychange'));

    await screen.findAllByRole('button', { name: /^Open Ada in #payments-api/ }, WAIT);
  });

  it('finds a thread by person, channel or word', async () => {
    draw({ channels: [threads()] });
    await forYou();
    fireEvent.click(screen.getByRole('button', { name: 'Search Team' }));
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'export' } });

    const zone = await forYou();
    expect(zone.getAllByRole('listitem')).toHaveLength(1);
    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'nothing like it' } });
    screen.getByText('Nothing here matches.');
  });
});

describe('Done and Later', () => {
  it('takes the row away, gives the focus to the next and brings it back with Undo', async () => {
    draw({ channels: [threads()] });
    const zone = await forYou();
    const [first] = zone.getAllByRole('listitem');
    const done = within(first ?? document.body).getByRole('button', { name: 'Done' });
    done.focus();
    fireEvent.click(done);

    await waitFor(() => expect(zone.getAllByRole('listitem')).toHaveLength(2), WAIT);
    await waitFor(
      () => expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Open Omar/),
      WAIT,
    );
    fireEvent.click(await screen.findByRole('button', { name: 'Undo' }, WAIT));

    await waitFor(() => expect(zone.getAllByRole('listitem')).toHaveLength(3), WAIT);
    expect(await rowsOf({ sql: "SELECT * FROM team_marks WHERE kind = 'done'" })).toHaveLength(0);
  });

  it('moves a row to Later with the hour it comes back', async () => {
    draw({ channels: [threads()] });
    const zone = await forYou();
    const [first] = zone.getAllByRole('listitem');
    fireEvent.click(within(first ?? document.body).getByRole('button', { name: 'Later' }));

    const later = within(await screen.findByRole('region', { name: 'Later' }, WAIT));
    later.getByRole('button', { name: /^Open Ada in #payments-api.*Tomorrow 09:00/ });
    expect(later.queryByRole('button', { name: 'Later' })).toBeNull();
  });

  it('leaves the row when the press is not saved', async () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    draw({ channels: [threads()] });
    const zone = await forYou();
    injectDbFault({ match: /team_marks/, message: 'disk full' });
    const [first] = zone.getAllByRole('listitem');
    fireEvent.click(within(first ?? document.body).getByRole('button', { name: 'Done' }));

    await waitFor(
      () => expect(useAppStore.getState().notifications.length).toBeGreaterThan(0),
      WAIT,
    );
    expect(zone.getAllByRole('listitem')).toHaveLength(3);
    warn.mockRestore();
  });
});

describe('the keys', () => {
  it('move, open, put away, answer, search and go back', async () => {
    draw({ channels: [threads()] });
    const zone = await forYou();
    const selected = () =>
      zone
        .getAllByRole('listitem')
        .findIndex((row) => row.querySelector('[data-selected="true"], [aria-current]') !== null);

    press('j');
    await waitFor(() => expect(selected()).toBe(0), WAIT);
    press('j');
    await waitFor(() => expect(selected()).toBe(1), WAIT);
    press('k');
    await waitFor(() => expect(selected()).toBe(0), WAIT);

    fireEvent.keyDown(document.body, { key: 'Enter', code: 'Enter' });
    await reader();
    screen.getByText('1 of 3');
    press('e');
    await screen.findByText('1 of 2', undefined, WAIT);

    press('l');
    await waitFor(() => expect(screen.queryByText('1 of 2')).toBeNull(), WAIT);
    press('r');
    const field = await screen.findByRole('textbox', { name: 'Reply in #payments-api' }, WAIT);
    expect(document.activeElement).toBe(field);
    press('e', field);
    press('j', field);
    await reader();
    fireEvent.change(field, { target: { value: 'on it' } });

    fireEvent.keyDown(field, { key: 'Escape', code: 'Escape' });
    await reader();
    expect(screen.queryByRole('textbox')).toBeNull();
    const reply = screen.getByRole('button', { name: 'Reply' });
    expect(document.activeElement).toBe(reply);
    fireEvent.click(reply);
    expect(screen.getByRole('textbox')).toHaveProperty('value', 'on it');
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });

    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    await waitFor(
      () => expect(document.activeElement?.getAttribute('aria-label')).toMatch(/^Open /),
      WAIT,
    );
    await screen.findByRole('region', { name: 'Channels' }, WAIT);
    fireEvent.keyDown(document.body, { key: '/', code: 'Slash' });
    expect(document.activeElement).toBe(await screen.findByRole('searchbox', undefined, WAIT));
  });
});

describe('a thread', () => {
  it('opens the one a session was made from, even when no row holds it', async () => {
    const opened = vi.fn(() => undefined);
    draw({
      channels: [readChannel({ messages: [chatter] })],
      asked: { channelId: 'C1', threadTs: chatter.ts },
      handlers: { slack_reader_open_thread: opened },
    });

    const thread = within(await reader());
    await thread.findByRole('article', { name: 'Message from Omar' }, WAIT);
    expect(opened).toHaveBeenCalledWith({ workspaceId, channelId: 'C1', threadTs: chatter.ts });
  });

  it.each([
    ['not_found', 'Slack says this thread is gone'],
    ['http', "Slack didn't give this thread"],
  ])('says why it is not here for %s, with Retry and Open in Slack', async (kind, words) => {
    const opened = vi.fn((_args: unknown) => undefined);
    const watched = vi.fn(() => PERSON);
    const asked = { channelId: 'C9', threadTs: tsAt({ at: 5 }) };
    draw({
      channels: [readChannel({ messages: [chatter] })],
      threadFailures: [{ ...asked, kind }],
      asked,
      handlers: { slack_reader_open_thread: opened, slack_reader_watch: watched },
    });

    const status = within(await screen.findByRole('status', undefined, WAIT));
    await status.findByText(words, undefined, WAIT);
    expect(screen.queryByLabelText('Reading this thread')).toBeNull();
    fireEvent.click(status.getByRole('button', { name: 'Open in Slack' }));
    await waitFor(() => expect(openLinkOrThrow).toHaveBeenCalled(), WAIT);

    opened.mockClear();
    watched.mockClear();
    fireEvent.click(status.getByRole('button', { name: 'Retry' }));
    await waitFor(() => expect(watched).toHaveBeenCalled(), WAIT);
    expect(opened.mock.calls).toEqual([
      [{ workspaceId, channelId: 'C9', threadTs: null }],
      [{ workspaceId, ...asked }],
    ]);
  });

  it('stays closed when it is left while Retry asks for it', async () => {
    const opened = vi.fn((_args: unknown) => undefined);
    const watched = vi.fn(() => PERSON);
    const asked = { channelId: 'C9', threadTs: tsAt({ at: 5 }) };
    draw({
      channels: [readChannel({ messages: [chatter] })],
      threadFailures: [{ ...asked, kind: 'http' }],
      asked,
      handlers: { slack_reader_open_thread: opened, slack_reader_watch: watched },
    });
    const retry = await screen.findByRole('button', { name: 'Retry' }, WAIT);
    watched.mockClear();
    fireEvent.click(retry);
    press('Escape');

    await waitFor(() => expect(watched).toHaveBeenCalled(), WAIT);
    await screen.findByRole('region', { name: 'Channels' }, WAIT);
    expect(opened.mock.lastCall).toEqual([{ workspaceId, channelId: 'C9', threadTs: null }]);
  });

  it('says so when Slack never answered, and Retry reads it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let isAnswering = false;
    draw({
      channels: [threads()],
      asked: { channelId: 'C1', threadTs: mention.ts },
      handlers: {
        slack_reader_watch: () => {
          if (!isAnswering) {
            throw { kind: 'http', message: 'no answer' };
          }
          return PERSON;
        },
      },
    });
    await screen.findByText("Slack didn't give this thread", undefined, WAIT);
    warn.mockRestore();

    isAnswering = true;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByRole('article', { name: 'Message from Ada' }, WAIT);
    expect(screen.queryByText("Slack didn't give this thread")).toBeNull();
  });

  it('is read when Slack gave it, whatever its count says', async () => {
    const head = { ...mention, replyCount: 3, latestReplyTs: tsAt({ at: 140 }) };
    const answer = said({ at: 120, by: OMAR, thread: 100, text: 'looking now' });
    draw({
      channels: [
        readChannel({
          messages: [head],
          threads: [threadOf({ messages: [head, answer], readTo: 140 })],
        }),
      ],
    });
    await openRow(/^Open Ada in #payments-api.*refund/);
    const thread = within(await reader());
    await thread.findByText('looking now', undefined, WAIT);

    expect(thread.queryByLabelText('Reading this thread')).toBeNull();
    await waitFor(
      async () =>
        expect(await rowsOf({ sql: "SELECT last_ts FROM team_marks WHERE kind = 'seen'" })).toEqual(
          [{ last_ts: tsAt({ at: 140 }) }],
        ),
      WAIT,
    );
  });

  it('takes the dot away once it was on screen, and marks nothing else', async () => {
    draw({ channels: [threads()] });
    await openRow(/^Open Ada in #payments-api.*refund/);
    await reader();

    await waitFor(
      async () =>
        expect(
          await rowsOf({ sql: "SELECT kind, last_ts FROM team_marks WHERE kind <> 'waiting'" }),
        ).toEqual([{ kind: 'seen', last_ts: mention.ts }]),
      WAIT,
    );
  });

  it('gives a message no row of its own for a reaction nobody left', async () => {
    const liked = said({
      at: 110,
      by: OMAR,
      thread: 100,
      text: 'looking now',
      reactions: [{ name: 'eyes', count: 1, users: [ADA] }],
    });
    draw({
      channels: [
        readChannel({ messages: [mention], threads: [threadOf({ messages: [mention, liked] })] }),
      ],
    });
    await openRow(/^Open Ada in #payments-api.*refund/);
    const thread = within(await reader());
    const isBesideText = (article: HTMLElement) =>
      article.querySelector('[data-thread-reactions]')?.parentElement === article;

    expect(thread.getAllByRole('article').map(isBesideText)).toEqual([true, false]);
    expect(thread.getAllByRole('button', { name: 'Add a reaction' })).toHaveLength(2);
  });

  it('opens in Slack with O', async () => {
    draw({ channels: [threads()] });
    await openRow(/^Open Ada in #payments-api.*refund/);
    await reader();
    press('o');

    await waitFor(
      () =>
        expect(openLinkOrThrow).toHaveBeenCalledWith(
          expect.objectContaining({ url: 'https://harborline.slack.com/archives/C1/p1' }),
        ),
      WAIT,
    );
  });

  it('folds what is between the first message and the last ones', async () => {
    const replies = Array.from({ length: 30 }, (_, index) =>
      said({ at: 200 + index * 400, by: index % 2 === 0 ? ADA : OMAR, thread: 100 }),
    );
    const head = {
      ...mention,
      replyCount: replies.length,
      latestReplyTs: replies.at(-1)?.ts ?? '',
    };
    draw({
      channels: [
        readChannel({
          messages: [head],
          threads: [
            {
              ...threadOf({ messages: [head, ...replies] }),
              lastReadTs: replies.at(-1)?.ts ?? null,
            },
          ],
        }),
      ],
    });
    await openRow(/^Open Ada in #payments-api.*refund/);
    const thread = within(await reader());
    expect(thread.getAllByRole('article')).toHaveLength(4);

    fireEvent.click(thread.getByRole('button', { name: '27 earlier replies' }));
    expect(thread.getAllByRole('article')).toHaveLength(31);
  });
});

describe('a reply', () => {
  const write = async (handlers: Handlers) => {
    draw({ channels: [threads()], handlers });
    await openRow(/^Open Ada in #payments-api.*refund/);
    fireEvent.click(await screen.findByRole('button', { name: 'Reply' }, WAIT));
    fireEvent.change(screen.getByRole('textbox', { name: 'Reply in #payments-api' }), {
      target: { value: 'on it' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send to #payments-api' }));
  };

  it('shows in the thread, closes the field and gives the focus back', async () => {
    await write({
      slack_post_reply: () => ({
        ...said({ at: 7_000, by: ME, text: 'on it', thread: 100 }),
        botId: null,
      }),
    });

    const thread = within(await reader());
    await thread.findByText('on it', undefined, WAIT);
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull(), WAIT);
    expect(document.activeElement).toBe(screen.getByRole('button', { name: 'Reply' }));
  });

  it('keeps the text and the reason when Slack refuses it', async () => {
    await write({
      slack_post_reply: () => {
        throw REFUSED;
      },
    });

    await screen.findByRole('button', { name: 'Send again' }, WAIT);
    const field = screen.getByRole('textbox', { name: 'Reply in #payments-api' });
    expect(field).toHaveProperty('value', 'on it');
    const reason = document.getElementById(field.getAttribute('aria-describedby') ?? '');
    expect(reason?.textContent).toContain('Join this channel in Slack first.');
  });

  it('opens again with the reason when Slack refuses it after it was closed', async () => {
    const answer = deferred<never>();
    await write({ slack_post_reply: () => answer.promise });
    const field = screen.getByRole('textbox', { name: 'Reply in #payments-api' });
    await waitFor(() => expect(field).toHaveProperty('readOnly', true), WAIT);
    press('Escape');
    await waitFor(() => expect(screen.queryByRole('textbox')).toBeNull(), WAIT);

    answer.reject(REFUSED);

    await screen.findByRole('button', { name: 'Send again' }, WAIT);
    expect(screen.getByRole('textbox', { name: 'Reply in #payments-api' })).toHaveProperty(
      'value',
      'on it',
    );
  });

  it('says it may have been sent, and offers to look in Slack', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    await write({
      slack_post_reply: () => {
        throw { kind: 'http', message: 'timeout' };
      },
      slack_has_reply: () => false,
    });

    await screen.findByText("Slack didn't answer. It may have been sent.", undefined, WAIT);
    expect(screen.getAllByRole('button', { name: 'Open in Slack' })).toHaveLength(2);
    screen.getByRole('button', { name: 'Send again' });
    warn.mockRestore();
  });
});

describe('Team with a key that reads more', () => {
  const FULL = {
    rights: {
      canReadPrivate: true,
      canReadDirect: true,
      canReadGroupTalks: true,
      canReadMyGroups: true,
    },
  };
  const talkOf = (index: number, message: TeamMessage): TeamChannel =>
    readChannel({
      channelId: `D${index}`,
      name: '',
      kind: 'direct',
      withUserIds: [index % 2 === 0 ? ADA : OMAR],
      messages: [message],
    });

  it('draws private channels like the others, with no line about the key', async () => {
    draw({ channels: [readChannel({ kind: 'private', messages: [chatter] })], reach: FULL });

    await screen.findByRole('group', { name: '#payments-api' }, WAIT);
    expect(screen.queryByText('Your key reads public channels only.')).toBeNull();
    expect(screen.queryByRole('region', { name: 'Direct messages' })).toBeNull();
  });

  it('offers only a reply on a thread of a private channel', async () => {
    draw({ channels: [{ ...threads(), kind: 'private' }], reach: FULL });
    await openRow(/^Open Ada in #payments-api.*refund/);

    await reader();
    const dock = within(await screen.findByRole('region', { name: 'Next step' }, WAIT));
    expect(dock.getAllByRole('button').map((button) => button.textContent)).toEqual(['Reply']);
  });

  it('puts an unanswered direct message in For you and folds the others after three', async () => {
    const mine = Array.from({ length: 5 }, (_, index) =>
      talkOf(index + 1, said({ at: 100 + index, by: ME, text: `answer ${index}` })),
    );
    draw({
      channels: [readChannel(), talkOf(0, said({ at: 300, by: ADA, text: 'lunch?' })), ...mine],
      reach: { ...FULL, talksRead: { done: 6, total: 312 } },
    });

    (await forYou()).getByRole('button', { name: /^Open Ada/ });
    const talks = within(screen.getByRole('region', { name: 'Direct messages' }));
    expect(talks.getAllByRole('listitem')).toHaveLength(3);
    talks.getByRole('button', { name: '2 more direct messages' });
    const mineLast = talks.getByRole('button', { name: 'Open Omar: You: answer 4' });
    expect(mineLast.closest('li')?.textContent).toMatch(/^O/);
    talks.getByText('Reading 6 of 312');
  });

  it('answers a direct message outside a thread, and offers agents nothing', async () => {
    const posted = vi.fn((_args: unknown) => ({
      ...said({ at: 7_000, by: ME, text: 'on it' }),
      botId: null,
    }));
    draw({
      channels: [readChannel(), talkOf(0, said({ at: 300, by: ADA, text: 'lunch?' }))],
      reach: FULL,
      handlers: { slack_post_reply: posted },
    });
    await openRow(/^Open Ada/);

    await screen.findByRole('article', { name: 'Messages with Ada' }, WAIT);
    expect(screen.queryByRole('button', { name: /session/i })).toBeNull();
    fireEvent.click(await screen.findByRole('button', { name: 'Reply' }, WAIT));
    fireEvent.change(screen.getByRole('textbox', { name: 'Reply to Ada' }), {
      target: { value: 'on it' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send to Ada' }));
    await waitFor(
      () => expect(posted).toHaveBeenCalledWith(expect.objectContaining({ threadTs: '0' })),
      WAIT,
    );
  });

  it('follows the channel of a mention found elsewhere, and draws nothing else of it', async () => {
    const { credentialId, createdAt, updatedAt } = aSlackBinding({ workspaceId });
    await upsertIntegrationCredential(storySqlite(), {
      id: credentialId,
      provider: 'slack',
      label: 'robin',
      account: 'Harborline',
      createdAt,
      updatedAt,
    });
    const found = readChannel({
      channelId: 'C9',
      name: 'ops-alerts',
      isFound: true,
      threads: [threadOf({ messages: [mention] })],
    });
    draw({
      channels: [readChannel({ messages: [chatter] }), found],
      reach: FULL,
      config: { followedChannels: [{ id: 'C1', name: 'payments-api' }] },
    });

    fireEvent.click((await forYou()).getByRole('button', { name: 'Follow #ops-alerts' }));
    await waitFor(
      () =>
        expect(
          useAppStore
            .getState()
            .workspaceIntegrations[workspaceId]?.flatMap(({ config }) =>
              'followedChannels' in config ? config.followedChannels : [],
            ),
        ).toEqual([
          { id: 'C1', name: 'payments-api' },
          { id: 'C9', name: 'ops-alerts' },
        ]),
      WAIT,
    );
    expect(screen.queryByRole('group', { name: '#ops-alerts' })).toBeNull();
  });
});
