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

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertProject, insertWorkspace } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { nextProjectId, nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamFeed } from '../../../../app/components/TeamFeed';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStorySession,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  scriptedVoiceModel,
  storySqlite,
  voiceTestKit,
  type StoryStore,
} from '../../../../store/storyHarness';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { LIST_ASK } from '../../../commands/map/listAsk';
import { LIST_LOOK } from '../../../commands/map/listLook';
import { resolveSpokenArgs } from '../../../commands/resolve/resolveSpokenArgs';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { taskAnswers } from '../../../tracker-create/testing/taskAnswers';
import { trackerBindingsOf } from '../../../voice/tasks/testing/trackerBindingsOf';
import { registerChatBackend } from '../../../workspace-chat/activeChatBackend';
import { tauriChatBackend } from '../../../workspace-chat/tauriChatBackend';
import { changeLookTurn } from '../../bug/changeLookTurn';
import { LOOK_REFUSALS } from '../../bug/LOOK_REFUSALS';
import { tellLookOver } from '../../bug/tellLookOver';
import { ADA, ME, nowAt, said } from '../../rows/testing/teamFixtures';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { NOW, mention, readChannel, stubSlack, threads } from './testing/teamPageStory';
import { TeamPage } from './index';

type Say = () => string | Promise<string>;

type OpenParams = {
  readonly say?: Say;
  readonly channel?: TeamChannel;
  readonly row?: RegExp;
};

type AskParams = {
  readonly said: string;
  readonly tool?: string;
};

const WAIT = { timeout: 10_000 };
const REFUND = /^Open Ada.*refund/;
const LOOK = 'Look into it';
const ACCOUNT = {
  happens: 'A refund loses a cent.',
  expected: 'It keeps it.',
  when: '',
  repeat: '',
  names: ['roundRefund'],
};
const FINDING = {
  cause: 'The refund is rounded twice.',
  sure: 'likely',
  places: [{ path: 'src/refund.ts', line: 12 }],
  proof: 'Refund 10.005.',
  unknown: '',
  lookedAt: 'src/refund.ts',
};

const posted = vi.fn();
let agentPrompts: Array<string> = [];
let model: ReturnType<typeof scriptedVoiceModel>;
let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const told = () => JSON.stringify({ account: ACCOUNT, needs: [] });
let runTurn = vi.fn();

const draw = async ({ say = told, channel = threads(), row = REFUND }: OpenParams = {}) => {
  useAppStore.setState(connectedAnthropicState());
  stubSlack({
    channels: [channel],
    handlers: {
      ...taskAnswers,
      slack_get_permalink: () => 'https://harborline.slack.com/archives/C1/p1',
      slack_post_reply: posted,
      chat_attachments_remove: undefined,
      chat_confined_provider: () => 'anthropic',
      code_lines_read: ({ places }: { readonly places: ReadonlyArray<unknown> }) =>
        places.map(() => ({
          isThere: true,
          branch: 'ada/refund-parts',
          change: {
            kind: 'committed',
            sha: 'a1b2c3d4e5f6',
            author: 'Omar',
            changedAt: 1_765_800_000,
            subject: 'Round each line (#212)',
          },
        })),
      summarize_cancel: () => undefined,
      voice_warm_start: () => {
        throw new Error('no warm process here');
      },
      slack_public_channels: () => ({
        teamId: 'T1',
        userId: ME,
        publicIds: [channel.channelId],
        unsureIds: [],
      }),
      slack_public_thread: () => ({
        teamId: 'T1',
        userId: ME,
        messages: channel.threads[0]?.messages ?? [],
      }),
      summarize_session: async (params: Parameters<typeof model.summarize>[0]) => {
        const prompt = JSON.stringify(params);
        if (prompt.includes('Place on screen')) {
          return model.summarize(params);
        }
        agentPrompts.push(prompt);
        const result = await say();
        const stdout = JSON.stringify({ type: 'result', subtype: 'success', result });
        return { stdout, stderr: '', exitCode: 0 };
      },
    },
  });
  useAppStore.setState({
    workspaceIntegrations: {
      [workspaceId]: [
        aSlackBinding({
          workspaceId,
          config: { followedChannels: [{ id: channel.channelId, name: channel.name }] },
        }),
        ...trackerBindingsOf({ workspaceId }).filter(({ provider }) => provider === 'linear'),
      ],
    },
  });
  render(
    <ToastProvider>
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={null} />
    </ToastProvider>,
  );
  await screen.findByRole('button', { name: row }, WAIT);
};

const openRow = async (name: RegExp, reply = /^Reply in #/) => {
  fireEvent.click(await screen.findByRole('button', { name }, WAIT));
  await screen.findByRole('textbox', { name: reply }, WAIT);
  await waitFor(
    () => expect(screen.getByRole('button', { name }).hasAttribute('aria-current')).toBe(true),
    WAIT,
  );
};

const askFido = ({ said, tool = 'list.look' }: AskParams) => {
  model.say({ text: JSON.stringify({ calls: [{ tool, args: {} }], final: true }) });
  const kit = voiceTestKit({ store: useAppStore, extra: [LIST_ASK, LIST_LOOK] });
  return act(() =>
    useAppStore.getState().submitUtterance({
      text: said,
      language: 'en',
      source: 'voice',
      ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
    }),
  );
};

const hit = (key: string) =>
  act(() => {
    fireEvent.keyDown(document.body, { key, code: `Key${key.toUpperCase()}` });
  });
const step = () => useAppStore.getState().voicePlan?.steps[0];
const turnsOf = (threadTs: string) =>
  useAppStore.getState().teamChats[teamThreadKeyOf({ workspaceId, channelId: 'C1', threadTs })] ??
  [];
const press = async (name: string) => {
  const button = await screen.findByRole('button', { name }, WAIT);
  await act(async () => {
    fireEvent.click(button);
  });
};
const looked = () => screen.findByRole('heading', { name: FINDING.cause }, WAIT);
const nothingPosted = () => {
  expect(posted).not.toHaveBeenCalled();
  expect(useAppStore.getState().teamReplies).toEqual({});
};

beforeAll(async () => {
  useAppStore = await importStore();
  await import('../../../../store/slices/voice/runVoiceLoop');
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  posted.mockReset();
  agentPrompts = [];
  model = scriptedVoiceModel();
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: workspaceId, name: 'Harborline' }),
  });
  const project = buildStoryProject({
    id: nextProjectId(),
    workspaceId,
    name: 'ledger-core',
    rootPath: '/repo/ledger-core',
  });
  await insertProject({ db: storySqlite(), project });
  useAppStore.setState({ currentWorkspaceId: workspaceId, projects: [project] });
  runTurn = vi.fn(async ({ onText }: { readonly onText: (text: string) => void }) => {
    onText(JSON.stringify(FINDING));
    return { status: 'done' };
  });
  registerChatBackend({
    backend: { ...tauriChatBackend, runTurn, cancelTurn: async () => undefined },
  });
});

afterEach(() => {
  cleanup();
  registerChatBackend({ backend: tauriChatBackend });
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a look into the open thread', () => {
  it('runs from its button and ends in the column, with the last change of the line', async () => {
    await draw();
    await openRow(REFUND);

    await press(LOOK);

    await looked();
    screen.getByRole('button', { name: 'Open ledger-core/src/refund.ts:12' });
    screen.getByText(/^Omar, .*a1b2c3d, Round each line \(#212\)$/);
    screen.getByText('ledger-core on ada/refund-parts');
    screen.getByText('Likely');
    expect(agentPrompts[0]).toContain('can you look at the refund?');
    nothingPosted();
  });

  it('runs from its key, once for each press', async () => {
    await draw();
    await openRow(REFUND);
    hit('i');
    await looked();
    expect(screen.queryByRole('button', { name: 'Look into this message' })).toBeNull();

    hit('r');
    hit('i');

    await waitFor(() => expect(turnsOf(mention.ts)).toHaveLength(2), WAIT);
  });

  it('says why its key started nothing, and starts nothing later', async () => {
    await draw();
    await openRow(REFUND);
    const { projects } = useAppStore.getState();
    act(() => useAppStore.setState({ projects: [] }));

    hit('i');

    await screen.findByText(LOOK_REFUSALS.code, undefined, WAIT);
    act(() => useAppStore.setState({ projects }));
    await screen.findByRole('button', { name: LOOK }, WAIT);
    expect(turnsOf(mention.ts)).toEqual([]);
    expect(agentPrompts).toEqual([]);
  });

  it('shows what it reads, and Stop leaves no question in the field', async () => {
    await draw({ say: () => new Promise<string>(() => undefined) });
    await openRow(REFUND);
    await press(LOOK);
    await screen.findByRole('list', { name: 'What was read' }, WAIT);
    screen.getByText('Reading the thread, then your code. It can take a few minutes.');
    expect(screen.getByRole('button', { name: LOOK })).toHaveProperty('disabled', true);

    await press('Stop');

    await waitFor(() => expect(turnsOf(mention.ts)).toEqual([]), WAIT);
    expect(
      await screen.findByRole('textbox', { name: 'Ask, only you see it' }, WAIT),
    ).toHaveProperty('value', '');
  });

  it('waits for a press in a private channel, and shows what the agent gets', async () => {
    await draw({ channel: { ...threads(), name: 'acme-layoffs', kind: 'private' } });
    await openRow(REFUND);
    await press(LOOK);
    await screen.findByText(ACCOUNT.happens, undefined, WAIT);
    expect(runTurn).not.toHaveBeenCalled();
    expect(screen.queryByText('Answer ready')).toBeNull();
    expect(screen.getByText('An analysis waits for you').getAttribute('role')).toBe('status');

    await press('Check in your code');

    await looked();
    expect(screen.getByText('Answer ready').getAttribute('role')).toBe('status');
    expect(JSON.stringify(runTurn.mock.calls)).not.toMatch(/acme-layoffs|look at the refund/);
  });

  it('asks again after a failure, from the account it had', async () => {
    runTurn.mockResolvedValueOnce({ status: 'done' });
    await draw();
    await openRow(REFUND);
    await press(LOOK);
    await press('Retry');

    await looked();
    expect(agentPrompts).toHaveLength(1);
  });

  it('shows three places and the start of a long cause, and opens the rest in place', async () => {
    const places = Array.from({ length: 5 }, (_, at) => ({ path: `src/part${at}.ts`, line: 1 }));
    runTurn.mockImplementation(async ({ onText }: { onText: (text: string) => void }) => {
      onText(JSON.stringify({ ...FINDING, places }));
      return { status: 'done' };
    });
    vi.spyOn(HTMLHeadingElement.prototype, 'scrollHeight', 'get').mockReturnValue(120);
    await draw();
    await openRow(REFUND);
    await press(LOOK);
    await looked();
    const shown = () => screen.getAllByRole('button', { name: /^Open ledger-core\/src\/part/ });
    expect(shown()).toHaveLength(3);
    const more = screen.getByRole('button', { name: 'Show more' });
    expect(more.getAttribute('aria-expanded')).toBe('false');

    await press('2 more');
    await press('Show more');

    expect(shown()).toHaveLength(5);
    const less = screen.getByRole('button', { name: 'Show less' });
    expect(less.getAttribute('aria-expanded')).toBe('true');
    await press('Show fewer');
    await press('Show less');
    expect(shown()).toHaveLength(3);
  });

  it('leaves the look to the head of the thread once the column holds something', async () => {
    const answer = () => JSON.stringify({ answer: 'Yes, it is real.' });
    await draw({ say: () => (agentPrompts.length === 1 ? told() : answer()) });
    await openRow(REFUND);
    await press('Ask, only you see it');
    const column = await screen.findByRole('complementary', { name: 'Only you see this' }, WAIT);
    fireEvent.click(await within(column).findByRole('button', { name: LOOK }, WAIT));
    await looked();
    expect(within(column).queryByRole('button', { name: LOOK })).toBeNull();
    expect(within(column).getAllByRole('button', { name: 'Create a task' })).toHaveLength(1);

    const field = within(column).getByRole('textbox', { name: 'Ask, only you see it' });
    fireEvent.change(field, { target: { value: 'Is it real?' } });
    fireEvent.keyDown(field, { key: 'Enter' });

    await within(column).findByText('Yes, it is real.', undefined, WAIT);
    const beside = within(field.parentElement ?? document.body);
    beside.getByRole('button', { name: 'Create a task' });
    beside.getByRole('button', { name: 'Start a session' });
    expect(within(column).queryByRole('button', { name: LOOK })).toBeNull();
    screen.getByRole('button', { name: LOOK });
  });

  it('opens first the task that the thread names and the look read', async () => {
    await draw();
    await openRow(REFUND);
    await press(LOOK);
    await looked();
    act(() => {
      const [turn] = turnsOf(mention.ts);
      changeLookTurn({
        workspaceId,
        channelId: 'C1',
        threadTs: mention.ts,
        turnId: turn?.id ?? '',
        look: {
          readTask: { key: 'LED-7', recordKey: 'linear:LED-7', url: 'https://acme.example' },
        },
      });
    });

    const open = await screen.findByRole('button', { name: 'Open LED-7' }, WAIT);
    expect(open.nextElementSibling?.textContent).toBe('Create a task');
  });

  it('keeps the next steps of each look apart', async () => {
    const sessionId = nextSessionId();
    const session = buildStorySession({ id: sessionId, workspaceId, goal: 'Mend the refund' });
    await draw();
    await openRow(REFUND);
    await press(LOOK);
    await looked();
    useAppStore.setState({
      createSession: async () => {
        useAppStore.setState({ sessions: [session] });
        return { session };
      },
    });
    await press('Start a session');
    await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
    const [, start] = screen.getAllByRole('button', { name: 'Start a session' });
    expect(start).toHaveProperty('disabled', false);
    await act(async () => {
      fireEvent.click(start ?? document.body);
    });
    await waitFor(() => expect(turnsOf(mention.ts)[0]?.look?.sessionId).toBe(sessionId), WAIT);
    await screen.findByRole('button', { name: /^Open the session / }, WAIT);

    hit('i');

    await waitFor(() => expect(turnsOf(mention.ts)[1]?.look?.stage).toBe('done'), WAIT);
    expect(screen.getAllByRole('button', { name: /^Open the session / })).toHaveLength(1);
    expect(screen.getAllByRole('button', { name: 'Start a session' })).toHaveLength(1);
  });

  it('puts the analysis in the task, and then shows the task in its place', async () => {
    await draw();
    await openRow(REFUND);
    await press(LOOK);
    await looked();

    await press('Create a task');
    const text = await screen.findByRole('textbox', { name: 'Text' }, WAIT);
    await waitFor(
      () => expect(text).toHaveProperty('value', expect.stringContaining('Analysis:')),
      WAIT,
    );
    expect(text).toHaveProperty('value', expect.stringContaining(FINDING.cause));

    fireEvent.click(await screen.findByRole('combobox', { name: 'Team' }, WAIT));
    fireEvent.click(await screen.findByRole('option', { name: 'Ledger' }, WAIT));
    await waitFor(
      () =>
        expect(screen.getByRole('button', { name: 'Create in Linear' })).toHaveProperty(
          'disabled',
          false,
        ),
      WAIT,
    );
    await press('Create in Linear');
    await waitFor(() => expect(turnsOf(mention.ts)[0]?.look?.task).not.toBeNull(), WAIT);
    const column = await screen.findByRole('complementary', { name: 'Only you see this' }, WAIT);
    fireEvent.click(await within(column).findByRole('button', { name: 'Done' }, WAIT));
    const { key } = turnsOf(mention.ts)[0]?.look?.task ?? { key: '' };
    expect((await screen.findAllByRole('button', { name: `Open ${key}` }, WAIT)).length).toBe(2);
    nothingPosted();
  });

  it('puts the analysis and the link in the goal of a session', async () => {
    await draw();
    await openRow(REFUND);
    await press(LOOK);
    await looked();

    await press('Start a session');

    const goal = await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
    expect(goal.textContent ?? '').toContain(FINDING.cause);
    expect(goal.textContent ?? '').toContain('https://harborline.slack.com/archives/C1/p1');
  });

  it('keeps a way to one more session of a direct message after the look made one', async () => {
    const talk = readChannel({
      kind: 'direct',
      name: '',
      withUserIds: [ADA],
      messages: [said({ at: 100, by: ADA, text: 'The refund loses a cent.' })],
    });
    await draw({ channel: talk, row: /^Open Ada/ });
    await openRow(/^Open Ada/, /^Reply to Ada/);
    await press(LOOK);
    await press('Check in your code');
    await looked();
    expect(screen.getAllByRole('button', { name: 'Start a session' })).toHaveLength(1);
    const session = buildStorySession({
      id: nextSessionId(),
      workspaceId,
      goal: 'Mend the refund',
    });
    const [chat] = Object.entries(useAppStore.getState().teamChats);
    const [key = '', turns = []] = chat ?? [];

    act(() =>
      useAppStore.setState({
        sessions: [session],
        teamChats: {
          [key]: turns.map((turn) => ({
            ...turn,
            look: turn.look === null ? null : { ...turn.look, sessionId: session.id },
          })),
        },
      }),
    );

    await screen.findByRole('button', { name: 'Open the session Mend the refund' }, WAIT);
    expect(screen.getAllByRole('button', { name: 'Start a session' })).toHaveLength(1);
  });

  it('keeps the goal the person typed when a message comes', async () => {
    const talk = readChannel({
      kind: 'direct',
      name: '',
      withUserIds: [ADA],
      messages: [said({ at: 100, by: ADA, text: 'The refund loses a cent.' })],
    });
    await draw({ channel: talk, row: /^Open Ada/ });
    await openRow(/^Open Ada/, /^Reply to Ada/);
    await press(LOOK);
    await press('Check in your code');
    await looked();
    await press('Start a session');
    const goal = await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
    fireEvent.change(goal, { target: { value: 'Mine' } });

    const feed = useAppStore.getState().teamFeeds[workspaceId];
    if (feed === undefined) {
      throw new Error('the feed was not read');
    }
    const channels = feed.channels.map((channel) => ({
      ...channel,
      messages: [...channel.messages, said({ at: 140, by: ADA, text: 'Any news?' })],
    }));
    act(() => useAppStore.setState({ teamFeeds: { [workspaceId]: { ...feed, channels } } }));

    await screen.findAllByText('Any news?', undefined, WAIT);
    expect(screen.getByRole('textbox', { name: 'Session goal' })).toHaveProperty('value', 'Mine');
  });

  it('settles a line of the bell that comes while its analysis is on screen', async () => {
    await draw();
    await openRow(REFUND);
    await press(LOOK);
    await looked();
    const lines = () => useAppStore.getState().notifications;
    expect(lines()).toEqual([]);

    vi.mocked(document.hasFocus).mockReturnValue(false);
    await act(() =>
      tellLookOver({ workspaceId, channelId: 'C1', threadTs: mention.ts, end: 'ready' }),
    );

    await waitFor(() => expect(lines()).toMatchObject([{ read: true }]), WAIT);
  });

  it('keeps going when the thread is closed, and the row says it is ready', async () => {
    let finish: (text: string) => void = () => undefined;
    await draw({
      say: () =>
        new Promise<string>((resolve) => {
          finish = resolve;
        }),
    });
    await openRow(REFUND);
    await press(LOOK);
    await waitFor(() => expect(agentPrompts).toHaveLength(1), WAIT);
    await openRow(/^Open Omar.*export/);

    await act(async () => finish(told()));

    await waitFor(() => expect(turnsOf(mention.ts)[0]?.look?.stage).toBe('done'), WAIT);
    expect(turnsOf(mention.ts)[0]?.status).toBe('done');
  });
});

describe('Fido and a look into the thread', () => {
  it('starts it like the button', async () => {
    await draw();
    await openRow(REFUND);

    await askFido({ said: 'look into this' });

    expect(step()).toMatchObject({
      status: 'done',
      describe: 'Look into this thread in #payments-api',
    });
    await looked();
    expect(JSON.stringify(useAppStore.getState().voiceTurns)).not.toContain(FINDING.cause);
    nothingPosted();
  });

  it('refuses while one runs, and is never green', async () => {
    await draw({ say: () => new Promise<string>(() => undefined) });
    await openRow(REFUND);
    await askFido({ said: 'look into this' });

    await askFido({ said: 'look into this' });

    expect(step()).toMatchObject({
      status: 'failed',
      reason: 'Something still runs on this thread. Look into it after that.',
    });
    expect(turnsOf(mention.ts)).toHaveLength(1);
  });

  it('says so when nothing is open', async () => {
    await draw();

    await askFido({ said: 'look into this' });

    expect(step()).toMatchObject({
      status: 'failed',
      reason: 'No Slack thread is open, so nothing was started.',
    });
  });

  it.each([
    ['list.look', 'look into this mail', 'nothing was started'],
    ['list.ask', 'ask about this mail', 'nothing was asked'],
    ['list.ask', 'chiedi su questa mail', 'nothing was asked'],
  ])('%s refuses "%s" while a thread is open', async (tool, said, ending) => {
    await draw();
    await openRow(REFUND);

    await askFido({ said, tool });

    expect(step()).toMatchObject({
      status: 'failed',
      reason: `A Slack thread is open, not a mail, so ${ending}.`,
    });
    expect(turnsOf(mention.ts)).toEqual([]);
  });
});
