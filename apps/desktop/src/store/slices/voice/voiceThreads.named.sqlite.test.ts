vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { insertWorkspace, setSetting } from '@goodboy/db';
import type { VoiceHistorySource, VoiceTurnItem, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { THEME_SET } from '../../../features/commands/map/themeSet';
import { resolveSpokenArgs } from '../../../features/commands/resolve/resolveSpokenArgs';
import { slackFeedStateOf } from '../../../features/team/look/testing/slackFeedStateOf';
import {
  ADA,
  ME,
  OMAR,
  channelOf,
  nowAt,
  said,
  threadOf,
  tsAt,
} from '../../../features/team/rows/testing/teamFixtures';
import type { TeamChannel, TeamMessage } from '../../../features/team/rows/teamSnapshot';
import { openFocusRef } from '../../../features/voice/openFocusRef';
import { replyTargetOf } from '../../../features/voice/reply/replyTargetOf';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { voiceTurnListOf } from '../../../test/voiceTurnListOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  scriptedVoiceModel,
  storySqlite,
  stubStoryInvoke,
  voiceTestKit,
  type StoryStore,
} from '../../storyHarness';

type Args = { readonly [name: string]: unknown };
type SlackParams = Omit<Parameters<typeof slackFeedStateOf>[0], 'workspaceId'>;
type ClockParams = { readonly day: number; readonly hour: number; readonly minute?: number };
type Head = { readonly by?: string | null; readonly text: string; readonly at: number };
type ThreadParams = Head & { readonly replies?: ReadonlyArray<Head> };
type ChannelsArgs = { readonly channelIds: ReadonlyArray<string> };

const YESTERDAY = 22;
const TODAY = 23;
const ITALIAN = 'qualcuno mi ha nominato su slack oggi?';
const ENGLISH = 'did anyone name me on Slack today?';
const NAMED_TODAY = { show: 'named', range: 'today' };

const clockAt = ({ day, hour, minute = 0 }: ClockParams): number =>
  (new Date(2026, 11, day, hour, minute).getTime() - nowAt({ at: 0 })) / 1000;

const NINE = clockAt({ day: TODAY, hour: 9, minute: 5 });
const TEN = clockAt({ day: TODAY, hour: 10, minute: 30 });
const LATE = clockAt({ day: YESTERDAY, hour: 23, minute: 59 });
const EARLY = clockAt({ day: TODAY, hour: 0, minute: 1 });
const NOW = nowAt({ at: clockAt({ day: TODAY, hour: 15 }) });

const hourOf = (at: number): string => formatClock({ at: nowAt({ at }) });

let store: StoryStore;
let kit: ReturnType<typeof voiceTestKit>;
let model: ReturnType<typeof scriptedVoiceModel>;
let workspaceId: WorkspaceId;

const lookWith = (args: Args): string =>
  JSON.stringify({ calls: [{ tool: 'look.threads', args }] });

const sayWith = (args: Args): string => JSON.stringify({ calls: [{ tool: 'say', args }] });

const ask = (text: string, language = 'en', source: VoiceHistorySource = 'typed') =>
  store.getState().submitUtterance({
    text,
    language,
    source,
    ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
  });

const turn = () => voiceTurnListOf({ state: store.getState() })[0];

const itemsOf = <K extends VoiceTurnItem['kind']>(kind: K) =>
  (turn()?.items ?? []).filter(
    (item): item is Extract<VoiceTurnItem, { readonly kind: K }> => item.kind === kind,
  );

const resultOf = (index: number): string => {
  const text = model.prompts[index]?.userMessage ?? '';
  return text.slice(text.indexOf('Results of this sentence so far:'));
};

const messageOf = ({ by = ADA, text, at }: Head, thread?: number): TeamMessage =>
  said({ at, by, text, ...(thread !== undefined && { thread }) });

const threadIn = ({ replies = [], ...head }: ThreadParams) =>
  threadOf({
    messages: [messageOf(head), ...replies.map((reply) => messageOf(reply, head.at))],
  });

const channelWith = (thread: ThreadParams, channel: Partial<TeamChannel> = {}): TeamChannel =>
  channelOf({ threads: [threadIn(thread)], ...channel });

const connect = (params: SlackParams): void => {
  const own = slackFeedStateOf({ workspaceId, ...params });
  store.setState(own);
};

const TWO_NAMED: ReadonlyArray<TeamChannel> = [
  channelWith({ text: `<@${ME}> can the refund wait?`, at: NINE }),
  channelWith(
    { by: OMAR, text: `the relay is slow, <@${ME}|robin>`, at: TEN },
    { channelId: 'C2', name: 'notify-relay' },
  ),
  channelWith({ text: 'lunch at noon', at: TEN }, { channelId: 'C3', name: 'ledger-core' }),
];

const namedIn = async (params: SlackParams, args: Args = NAMED_TODAY): Promise<string> => {
  connect(params);
  model.say({ text: lookWith(args) });
  model.say({ text: sayWith({ text: 'Done.' }) });
  await ask(ENGLISH);
  return resultOf(1);
};

beforeAll(async () => {
  store = await importStore();
  await import('./runVoiceLoop');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: NOW });
  await resetStoryStore();
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({ db, workspace: buildStoryWorkspace({ id: workspaceId }) });
  store.setState({ currentWorkspaceId: workspaceId, sessions: [], ...connectedAnthropicState() });
  model = scriptedVoiceModel();
  stubStoryInvoke({
    summarize_session: model.summarize,
    summarize_cancel: null,
    voice_warm_start: () => {
      throw new Error('no warm process here');
    },
    slack_list_users: () => [],
    slack_public_channels: ({ channelIds }: ChannelsArgs) => ({
      teamId: 'T1',
      userId: ME,
      publicIds: channelIds,
      unsureIds: [],
    }),
  });
  kit = voiceTestKit({ store, names: {}, extra: [THEME_SET] });
  await setSetting(
    storySqlite(),
    'voice.readsThreads',
    JSON.stringify({ isOn: true, allowed: ['anthropic'], refused: [] }),
  );
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe.each([
  { text: ITALIAN, language: 'it', answer: 'Sì, Ada e Omar.', question: 'Vuoi che apra la prima?' },
  { text: ENGLISH, language: 'en', answer: 'Yes, Ada and Omar.', question: 'Open the first?' },
])('$text', ({ text, language, answer, question }) => {
  const ROWS = [
    expect.objectContaining({ kind: 'thread', label: `Omar, ${hourOf(TEN)}, #notify-relay` }),
    expect.objectContaining({ kind: 'thread', label: `Ada, ${hourOf(NINE)}, #payments-api` }),
  ];

  it('is answered in one look, with who, where and when, and a row per thread', async () => {
    connect({ channels: TWO_NAMED });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: sayWith({ text: answer }) });

    await ask(text, language);

    const lines = resultOf(1);
    expect(lines).toContain('"channel":"#notify-relay","from":"Omar"');
    expect(lines).toContain(`"when":"${hourOf(TEN)}","isNamingThem":true`);
    expect(lines).toContain(`"when":"${hourOf(NINE)}","isNamingThem":true`);
    expect(lines).not.toContain('lunch');
    expect(turn()?.status).toBe('done');
    expect(itemsOf('answer')).toEqual([expect.objectContaining({ markdown: answer, refs: ROWS })]);
  });

  it('reads once when the model asks for the same look again, and still answers', async () => {
    connect({ channels: TWO_NAMED });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: lookWith({ range: 'today', show: 'named' }) });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: sayWith({ text: answer }) });

    await ask(text, language);

    expect(itemsOf('read')).toHaveLength(1);
    expect(resultOf(3)).toContain('answer now');
    expect(itemsOf('answer')[0]?.refs).toEqual(ROWS);
  });

  it('finds them when the model looks for the name of the person as a word', async () => {
    connect({ channels: TWO_NAMED });
    model.say({ text: lookWith({}) });
    model.say({ text: lookWith({ query: 'Robin' }) });
    model.say({ text: sayWith({ text: answer }) });

    await ask(text, language);

    expect(itemsOf('read').map(({ concluded }) => concluded)).toEqual([
      'Searched your Slack threads, 3 threads found',
      'Looked for your name in Slack, 2 mentions found',
    ]);
    expect(itemsOf('answer')[0]?.refs).toEqual(ROWS);
  });

  it('says a question that comes last, with the thread it is about', async () => {
    connect({ channels: TWO_NAMED });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: sayWith({ text: question, target: { handle: 'th1' } }) });

    await ask(text, language);

    expect(turn()?.status).toBe('done');
    expect(itemsOf('end')).toEqual([]);
    expect(itemsOf('answer')).toEqual([
      expect.objectContaining({
        markdown: question,
        refs: [ROWS[0]],
      }),
    ]);
  });

  it('shows the rows and never a green end when the answers after the look break', async () => {
    connect({ channels: TWO_NAMED });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: 'Ada and Omar did' });
    model.say({ text: 'Ada and Omar did' });

    await ask(text, language);

    expect(turn()?.status).toBe('failed');
    expect(itemsOf('end')).toEqual([]);
    expect(itemsOf('answer')).toEqual([
      expect.objectContaining({
        markdown: "I found these, but couldn't finish the answer.",
        refs: ROWS,
      }),
    ]);
  });
});

describe('the rows of who named the person', () => {
  it('are five at most, the newest first, and open the thread', async () => {
    const minutes = Array.from({ length: 12 }, (_, index) => index);
    connect({
      channels: [
        channelOf({
          threads: minutes.map((minute) =>
            threadIn({ text: `<@${ME}> look at part ${minute}`, at: NINE + minute * 60 }),
          ),
        }),
      ],
    });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: sayWith({ text: 'Ada, many times.' }) });
    await ask(ENGLISH);

    const refs = itemsOf('answer')[0]?.refs ?? [];
    expect(resultOf(1)).toContain('"isTruncated":true');
    expect(refs).toHaveLength(5);
    expect(refs[0]?.label).toBe(`Ada, ${hourOf(NINE + 11 * 60)}, #payments-api`);

    const [first] = refs;
    if (first !== undefined) {
      openFocusRef({ ref: first });
    }

    await vi.waitFor(() =>
      expect(store.getState().appStudio).toEqual({
        kind: 'team',
        thread: { channelId: 'C1', threadTs: tsAt({ at: NINE + 11 * 60 }) },
      }),
    );
  });

  it('never reach the disk or a later sentence', async () => {
    connect({ channels: TWO_NAMED });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: sayWith({ text: 'Ada and Omar.' }) });
    await ask(ENGLISH);
    model.say({ text: sayWith({ text: 'None.' }) });

    await ask('how many sessions are open');

    expect(model.prompts.at(-1)?.userMessage).not.toMatch(/notify-relay|payments-api/);
    const kept = await Promise.all([
      rowsOf({ sql: 'SELECT * FROM voice_threads' }),
      rowsOf({ sql: 'SELECT * FROM voice_turns' }),
    ]);
    expect(JSON.stringify(kept)).not.toMatch(/notify-relay|payments-api/);
  });
});

describe('what counts as being named', () => {
  const TO_ME = `<@${ME}> can you look?`;

  it('goes by the day of the message, on the clock of the person', async () => {
    const channels = [
      channelWith({ text: `${TO_ME} late`, at: LATE }),
      channelWith({ text: `${TO_ME} early`, at: EARLY }, { channelId: 'C2', name: 'notify-relay' }),
    ];

    const today = await namedIn({ channels });
    expect(today).toContain('early');
    expect(today).toContain(`"when":"${hourOf(EARLY)}"`);
    expect(today).not.toContain('late');

    model.prompts.length = 0;
    const yesterday = await namedIn({ channels }, { show: 'named', range: 'yesterday' });
    expect(yesterday).toContain('late');
    expect(yesterday).toContain(`"when":"Yesterday ${hourOf(LATE)}"`);
    expect(yesterday).not.toContain('early');
  });

  it('finds a reply deep in an old thread, and not the old message that opened it', async () => {
    const at = clockAt({ day: 10, hour: 9 });
    const result = await namedIn({
      channels: [
        channelWith({
          text: `${TO_ME} the old one`,
          at,
          replies: [
            { by: OMAR, text: 'on it', at: at + 60 },
            { by: OMAR, text: `${TO_ME} the deep one`, at: NINE },
            { by: ADA, text: 'thanks', at: TEN },
          ],
        }),
      ],
    });

    expect(result).toContain('the deep one');
    expect(result).toContain('"from":"Omar"');
    expect(result).toContain(`"when":"${hourOf(NINE)}"`);
    expect(result).not.toContain('the old one');
  });

  it('counts a group of theirs, and no other group', async () => {
    const channels = [
      channelWith({ text: '<!subteam^S1|@payments> the export broke', at: NINE }),
      channelWith(
        { text: '<!subteam^S2> the relay broke', at: TEN },
        { channelId: 'C2', name: 'notify-relay' },
      ),
    ];

    const result = await namedIn({ channels, myGroupIds: ['S1'] });

    expect(result).toContain('the export broke');
    expect(result).not.toContain('the relay broke');
  });

  it.each([
    { how: 'a robot', channels: [channelWith({ by: null, text: TO_ME, at: NINE })] },
    { how: 'the person', channels: [channelWith({ by: ME, text: TO_ME, at: NINE })] },
    {
      how: 'somebody in a private channel',
      channels: [channelWith({ text: TO_ME, at: NINE }, { name: 'acme-layoffs', kind: 'private' })],
    },
    {
      how: 'somebody in a channel only found, not followed',
      channels: [channelWith({ text: TO_ME, at: NINE }, { name: 'cascadia', isFound: true })],
    },
    { how: 'nobody', channels: [channelWith({ text: 'lunch at noon', at: NINE })] },
  ])('does not count $how, and says where it looked', async ({ channels }) => {
    const result = await namedIn({ channels: [...channels] });

    expect(result).toContain('Nobody named them today in the public channels they follow');
    expect(result).toContain('Private channels, direct messages');
    expect(result).not.toMatch(/can you look|acme-layoffs|cascadia|lunch/);
    expect(itemsOf('answer')[0]?.refs).toEqual([]);
  });

  it('keeps to one person or subject when the sentence names one', async () => {
    const result = await namedIn({ channels: TWO_NAMED }, { ...NAMED_TODAY, query: 'Ada' });

    expect(result).toContain('can the refund wait');
    expect(result).not.toContain('the relay is slow');
  });

  it('looks for another person with the same name as a word', async () => {
    connect({ channels: TWO_NAMED });
    store.setState((state) => ({
      slackUsers: {
        [workspaceId]: [
          ...(state.slackUsers[workspaceId] ?? []),
          { id: 'UROB', name: 'Robin Hale', isBot: false, isDeleted: false, avatarUrl: null },
        ],
      },
    }));
    model.say({ text: lookWith({ query: 'Robin' }) });
    model.say({ text: sayWith({ text: 'Done.' }) });

    await ask('what did Robin say on Slack');

    expect(resultOf(1)).not.toContain('isNamingThem');
  });
});

describe('a read that is not whole', () => {
  const PLAIN = channelWith({ text: 'lunch at noon', at: NINE });
  const failed = (channel: Partial<TeamChannel> = {}): TeamChannel =>
    channelOf({
      channelId: 'C2',
      name: 'notify-relay',
      isFirstPassOver: false,
      failure: 'offline',
      ...channel,
    });

  it('says how many channels are missing when nobody is found in the others', async () => {
    const result = await namedIn({ channels: [PLAIN, failed()] });

    expect(result).toContain('Nobody named them today');
    expect(result).toContain("Slack didn't give 1 channel");
    expect(result).not.toContain('isStillReading');
  });

  it('says what is missing beside the mentions it found', async () => {
    const result = await namedIn({ channels: [...TWO_NAMED, failed({ channelId: 'C9' })] });

    expect(result).toContain('can the refund wait');
    expect(result).toContain("Slack didn't give 1 channel");
  });

  it('counts a thread whose replies failed', async () => {
    connect({ channels: [PLAIN] });
    store.setState(({ teamFeeds }) => {
      const feed = teamFeeds[workspaceId];
      return feed === undefined
        ? {}
        : {
            teamFeeds: {
              [workspaceId]: {
                ...feed,
                threadFailures: [
                  { channelId: 'C1', threadTs: tsAt({ at: NINE }), kind: 'offline' },
                ],
              },
            },
          };
    });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: sayWith({ text: 'Done.' }) });

    await ask(ENGLISH);

    expect(resultOf(1)).toContain("Slack didn't give 1 thread");
  });

  it('never names a private channel, or counts it', async () => {
    const result = await namedIn({
      channels: [PLAIN, failed({ name: 'acme-layoffs', kind: 'private' })],
    });

    expect(result).not.toMatch(/acme-layoffs|didn't give/);
  });

  it.each([
    { how: 'every channel failed', args: NAMED_TODAY },
    { how: 'the one asked about failed', args: { ...NAMED_TODAY, channel: 'notify-relay' } },
    { how: 'the plain list has nothing either', args: { query: 'refund' } },
  ])('says it was not read when $how', async ({ args }) => {
    const isOneAsked = 'channel' in args;
    const result = await namedIn(
      { channels: [...(isOneAsked ? [PLAIN] : []), failed()] },
      { ...args },
    );

    expect(result).toContain("Slack doesn't answer now");
    expect(result).not.toMatch(/Nobody named|didn't find|isStillReading/);
  });

  it.each([
    { failure: 'key' as const, line: 'Slack refused the key' },
    { failure: 'mac' as const, line: "The Slack key couldn't be read on this computer" },
    { failure: 'away' as const, line: "Slack doesn't answer now" },
  ])('never says nobody when the last read failed: $failure', async ({ failure, line }) => {
    store.setState({ teamFailures: { [workspaceId]: failure } });

    const result = await namedIn({ channels: [PLAIN] });

    expect(result).toContain(line);
    expect(result).not.toContain('Nobody named');
  });

  it.each([
    { kind: 'scope', line: 'Slack refused the key' },
    { kind: 'secret', line: "The Slack key couldn't be read on this computer" },
  ])('says why when every channel failed: $kind', async ({ kind, line }) => {
    expect(await namedIn({ channels: [failed({ failure: kind })] })).toContain(line);
  });

  it('says a mention of a group can be missing when the key reads no groups', async () => {
    expect(await namedIn({ channels: [PLAIN] })).toContain('mention of a group');
  });
});

describe('a word beside who named the person', () => {
  it.each(['me', 'mi', 'Slack', 'nominato', 'Robin'])(
    'never hides the mentions: %s',
    async (query) => {
      const result = await namedIn({ channels: TWO_NAMED }, { ...NAMED_TODAY, query });

      expect(result).toContain('can the refund wait');
      expect(result).toContain('the relay is slow');
    },
  );

  it('is said to be missing, and no row stands for it on its own', async () => {
    const result = await namedIn({ channels: TWO_NAMED }, { ...NAMED_TODAY, query: 'Dana' });

    expect(result).toContain('None of these holds the words of the query');
    expect(itemsOf('answer')[0]?.refs).toEqual([]);
  });

  it('says nobody named them when there is no mention at all', async () => {
    const result = await namedIn(
      { channels: [channelWith({ text: 'lunch at noon', at: NINE })] },
      { ...NAMED_TODAY, query: 'Ada' },
    );

    expect(result).toContain('Nobody named them today');
  });
});

describe('the rows and the answer', () => {
  it('are of the last look for who named them, also when it found nobody', async () => {
    connect({ channels: [channelWith({ text: `<@${ME}> late`, at: LATE })] });
    model.say({ text: lookWith({ show: 'named', range: 'week' }) });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: sayWith({ text: 'Nobody named you today.' }) });

    await ask(ENGLISH);

    expect(itemsOf('read')).toHaveLength(2);
    expect(itemsOf('answer')[0]?.refs).toEqual([]);
  });

  it('hold nothing of an earlier look when the last one found nobody and the answer breaks', async () => {
    connect({ channels: [channelWith({ text: `<@${ME}> late`, at: LATE })] });
    model.say({ text: lookWith({ show: 'named', range: 'week' }) });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: 'Nobody did' });
    model.say({ text: 'Nobody did' });

    await ask(ENGLISH);

    expect(turn()?.status).toBe('failed');
    expect(itemsOf('read')).toHaveLength(2);
    expect(itemsOf('answer')).toEqual([]);
  });

  it('show each thread before the second mention of a busy one', async () => {
    const at = clockAt({ day: TODAY, hour: 11 });
    const busy = Array.from({ length: 40 }, (_, index) => ({
      text: `<@${ME}> part ${index}`,
      at: at + index,
    }));
    const [head, ...replies] = busy;
    const result = await namedIn({
      channels: [
        channelWith({ text: '', at, ...head, replies }),
        channelWith(
          { by: OMAR, text: `<@${ME}> the lone one`, at: NINE },
          { channelId: 'C2', name: 'notify-relay' },
        ),
      ],
    });

    expect(result).toContain('the lone one');
    expect(result).toContain('part 39');
    expect(itemsOf('answer')[0]?.refs).toHaveLength(2);
  });

  it('keep the rows when a step ran before the look', async () => {
    connect({ channels: TWO_NAMED });
    model.say({
      text: JSON.stringify({ calls: [{ tool: 'theme.set', args: { theme: 'dark' } }] }),
    });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: 'Ada and Omar did' });
    model.say({ text: 'Ada and Omar did' });

    await ask('go dark and tell me who named me on Slack today');

    expect(itemsOf('answer')[0]?.refs).toHaveLength(2);
    expect(itemsOf('end').at(-1)).toEqual({
      kind: 'end',
      text: "The rest didn't work. Ask for it again.",
      isStopped: true,
    });
    const [kept] = await rowsOf({ sql: 'SELECT * FROM voice_turns' });
    expect(JSON.stringify(kept).replaceAll('\\', '')).toContain(
      `"text":"The rest didn't work. Ask for it again.","isStopped":true`,
    );
  });

  it('are never read aloud in English after an Italian phrase', async () => {
    connect({ channels: TWO_NAMED });
    model.say({ text: lookWith(NAMED_TODAY) });
    model.say({ text: 'Ada e Omar' });
    model.say({ text: 'Ada e Omar' });

    await ask('dimmi chi ha scritto il mio nome nei canali di Slack oggi', 'it', 'voice');

    expect(itemsOf('answer')).toHaveLength(1);
    expect(replyTargetOf({ state: store.getState() })).toMatchObject({
      markdown: 'Non ha funzionato.',
      language: 'it',
    });
  });
});

describe('a day for the plain list', () => {
  it('keeps the threads with a message of that day', async () => {
    const result = await namedIn(
      {
        channels: [
          channelWith({ text: 'the old talk', at: clockAt({ day: 10, hour: 9 }) }),
          channelWith(
            { text: 'the new talk', at: NINE },
            { channelId: 'C2', name: 'notify-relay' },
          ),
        ],
      },
      { range: 'today' },
    );

    expect(result).toContain('the new talk');
    expect(result).not.toContain('the old talk');
  });
});
