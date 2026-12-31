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

import { act, cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { pressShortcut } from '../../../../__tests__/helpers/pressKey';
import { TeamFeed } from '../../../../app/components/TeamFeed';
import { ToastProvider } from '../../../../shared/components/Toast';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { selectGridTool } from '../../../../store/slices/drawer/selectGridTool';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { deferred } from '../../../integrations/testing/deferred';
import { ADA, ME, OMAR, nowAt, said, threadOf } from '../../rows/testing/teamFixtures';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { NOW, mention, readChannel, second, stubSlack, threads } from './testing/teamPageStory';
import { TeamPage } from './index';

type Say = (prompt: string) => string | Promise<string>;

type OpenParams = {
  readonly say?: Say;
  readonly channel?: TeamChannel;
};

const WAIT = { timeout: 10_000 };
const ASK = 'Ask, only you see it';
const REFUND = /^Open Ada.*refund/;
const EXPORT = /^Open Omar.*export/;
const QUESTION = 'is Ada always this slow';
const LONG_NAME =
  'settlement-export-and-reconciliation-of-northwind-and-cascadia-for-the-quarter-q';

const posted = vi.fn();
const cancelled = vi.fn();
let prompts: Array<string> = [];
let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const answer = (text: string) => JSON.stringify({ answer: text, check: null });
const draw = async ({ say = () => answer('Yes.'), channel = threads() }: OpenParams = {}) => {
  useAppStore.setState(connectedAnthropicState());
  stubSlack({
    channels: [channel],
    handlers: {
      slack_post_reply: posted,
      summarize_cancel: cancelled,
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
      summarize_session: async (args: unknown) => {
        const prompt = JSON.stringify(args);
        prompts.push(prompt);
        const result = await say(prompt);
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
      ],
    },
  });
  render(
    <ToastProvider>
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={null} />
    </ToastProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: REFUND }, WAIT));
  await replyField();
};

const replyField = () => screen.findByRole('textbox', { name: /^Reply in #/ }, WAIT);
const askField = () => screen.findByRole('textbox', { name: ASK }, WAIT);
const askButton = () => screen.findByRole('button', { name: new RegExp(`^${ASK}`) }, WAIT);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const type = (target: Element, value: string) => fireEvent.change(target, { target: { value } });
const press = (key: string, target: Element = document.activeElement ?? document.body) =>
  fireEvent.keyDown(target, { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key });
const pressKey = (name: string) => {
  const target = button(name);
  act(() => target.focus());
  fireEvent.click(target);
};
const openAsk = async () => {
  fireEvent.click(await askButton());
  return askField();
};
const askIt = async (question: string) => {
  type(await askField(), question);
  press('Enter', await askField());
};
const goTo = async (name: RegExp) => {
  const row = await screen.findByRole('button', { name }, WAIT);
  fireEvent.click(row);
  await waitFor(() => expect(row.closest('li')?.querySelector('[aria-current]')).not.toBeNull());
};
const pause = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
const keyOf = (threadTs: string) => teamThreadKeyOf({ workspaceId, channelId: 'C1', threadTs });
const turnsOf = (threadTs: string) => useAppStore.getState().teamChats[keyOf(threadTs)] ?? [];
const isFidoOpen = () =>
  selectGridTool({ state: useAppStore.getState(), kind: 'assistant' }) !== null;
const toggleFido = () =>
  act(() =>
    useAppStore.getState().toggleDrawer({ kind: 'assistant', sessionId: null, payload: null }),
  );
const nothingPosted = () => {
  expect(posted).not.toHaveBeenCalled();
  expect(useAppStore.getState().teamReplies).toEqual({});
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  posted.mockReset();
  cancelled.mockReset();
  prompts = [];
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
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe.each([
  ['beside the thread', 1_440],
  ['on a page of its own', 390],
])('words for the agent, %s', (_, width) => {
  beforeEach(() => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, width, 900),
    );
  });

  it('never reach Slack with Enter or with the send key', async () => {
    await draw();
    const field = await openAsk();
    type(field, QUESTION);
    pressShortcut({ id: 'composer.submit', target: field });
    await screen.findByText('Yes.', undefined, WAIT);
    await askIt('and today');
    await waitFor(() => expect(prompts).toHaveLength(2), WAIT);

    nothingPosted();
  });

  it('do not land in the reply once the column is closed', async () => {
    await draw();
    type(await openAsk(), QUESTION);
    press('Escape');

    await waitFor(() => expect(screen.queryByRole('textbox', { name: ASK })).toBeNull(), WAIT);
    expect(document.activeElement).toBe(await askButton());
    expect(await replyField()).toHaveProperty('value', '');
    expect(await openAsk()).toHaveProperty('value', QUESTION);
    nothingPosted();
  });

  it('come back to Ask only when a question is stopped', async () => {
    await draw({ say: () => new Promise<string>(() => undefined) });
    await openAsk();
    await askIt(QUESTION);
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }, WAIT));

    await waitFor(async () => expect(await askField()).toHaveProperty('value', QUESTION), WAIT);
    nothingPosted();
  });

  it('stay with their thread when I change thread', async () => {
    await draw();
    type(await openAsk(), QUESTION);
    await goTo(EXPORT);

    expect(await replyField()).toHaveProperty('value', '');
    expect(screen.queryByRole('textbox', { name: ASK })).toBeNull();
    expect(await openAsk()).toHaveProperty('value', '');
    await goTo(REFUND);
    expect(await askField()).toHaveProperty('value', QUESTION);
    nothingPosted();
  });
});

describe('an answer', () => {
  it('that lands after Clear is dropped', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openAsk();
    await askIt(QUESTION);
    fireEvent.click(await screen.findByRole('button', { name: 'Clear' }, WAIT));
    late.resolve(answer('Too late.'));
    await pause();

    expect(turnsOf(mention.ts)).toEqual([]);
    expect(screen.queryByText('Too late.')).toBeNull();
    expect(document.activeElement).toBe(await askField());
  });

  it('that lands after Stop is dropped', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openAsk();
    await askIt(QUESTION);
    fireEvent.click(await screen.findByRole('button', { name: 'Stop' }, WAIT));
    late.resolve(answer('Too late.'));
    await pause();

    expect(turnsOf(mention.ts)).toEqual([]);
    expect(await askField()).toHaveProperty('value', QUESTION);
  });

  it('that lands while I read another thread marks its row until I look', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openAsk();
    await askIt(QUESTION);
    await goTo(EXPORT);
    const row = await screen.findByRole('button', { name: REFUND }, WAIT);
    const isMarked = (label: string) =>
      within(row.closest('li') ?? row).queryByRole('img', { name: label }) !== null;
    const running = 'Your question is running';
    const ready = 'Your answer is ready';
    await waitFor(() => expect(isMarked(running)).toBe(true), WAIT);

    late.resolve(answer('Not always.'));
    await waitFor(() => expect(isMarked(ready)).toBe(true), WAIT);
    expect(screen.queryByText('Not always.')).toBeNull();
    expect(turnsOf(second.ts)).toEqual([]);

    await goTo(REFUND);
    await screen.findByText('Not always.', undefined, WAIT);
    await waitFor(() => expect(isMarked(ready)).toBe(false), WAIT);
  });

  it('keeps its mark while the window is behind another one', async () => {
    vi.spyOn(document, 'hasFocus').mockReturnValue(false);
    await draw();
    await openAsk();
    await askIt(QUESTION);
    await screen.findByText('Yes.', undefined, WAIT);
    await pause();
    expect(useAppStore.getState().teamAsides[keyOf(mention.ts)]?.seen).toEqual([]);

    vi.spyOn(document, 'hasFocus').mockReturnValue(true);
    act(() => void window.dispatchEvent(new Event('focus')));
    await waitFor(
      () => expect(useAppStore.getState().teamAsides[keyOf(mention.ts)]?.seen).toHaveLength(1),
      WAIT,
    );
  });

  it('never takes the focus from the reply', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openAsk();
    await askIt(QUESTION);
    const field = await replyField();
    act(() => field.focus());
    late.resolve(answer('Not always.'));
    await screen.findByText('Not always.', undefined, WAIT);

    expect(document.activeElement).toBe(field);
  });

  it('keeps the question and offers Retry when it fails', async () => {
    let round = 0;
    await draw({
      say: () => {
        round += 1;
        return round < 3 ? 'no shape at all' : answer('Yes.');
      },
    });
    await openAsk();
    await askIt(QUESTION);
    const retry = await screen.findByRole('button', { name: 'Retry' }, WAIT);
    screen.getByText(QUESTION);
    expect(screen.queryByRole('button', { name: 'Draft a reply' })).toBeNull();
    round = 3;
    fireEvent.click(retry);

    await screen.findByText('Yes.', undefined, WAIT);
    nothingPosted();
  });
});

describe('what an answer read', () => {
  const need = (...needs: ReadonlyArray<Record<string, string>>) =>
    JSON.stringify({ answer: null, needs });

  it('stands in one line, with the thread it opened as a link', async () => {
    const wait = deferred<string>();
    const says: Array<string | Promise<string>> = [
      need({ from: 'channel', words: 'export' }),
      need({ from: 'thread', id: 'th1' }),
      wait.promise,
    ];
    await draw({ say: () => says.shift() ?? answer('Yes.') });
    await openAsk();
    await askIt(QUESTION);
    expect(await screen.findByText('Writing the answer', {}, WAIT)).toBeDefined();
    wait.resolve(answer('Omar asked the same.'));

    await screen.findByText('Omar asked the same.', {}, WAIT);
    const link = screen.getByRole('button', { name: /^Open #/ });
    const line = link.parentElement?.parentElement?.textContent ?? '';
    expect(line).toMatch(/^This thread, #payments-api\s· Claude$/);
    expect(line).not.toContain('$0');
    expect(screen.queryByRole('button', { name: 'Check in your code' })).toBeNull();

    fireEvent.click(link);
    await pause();
    expect(turnsOf(mention.ts)).toHaveLength(1);
  });

  it('says that it stopped at the limit', async () => {
    const says = [
      need({ from: 'channel', words: 'export' }),
      need({ from: 'channel', words: 'refund' }),
      JSON.stringify({ answer: 'As far as I saw.', needs: [{ from: 'channel', words: 'late' }] }),
    ];
    await draw({ say: () => says.shift() ?? answer('Yes.') });
    await openAsk();
    await askIt(QUESTION);

    await screen.findByText('As far as I saw.', {}, WAIT);
    screen.getByText(/stopped at the limit/);
  });
});

describe('Draft a reply', () => {
  const answered = async (say: Say) => {
    let round = 0;
    await draw({
      say: (prompt) => {
        round += 1;
        return round === 1 ? answer('It rounds in splitRefund.') : say(prompt);
      },
    });
    await openAsk();
    await askIt('where is the cent');
    await screen.findByText('It rounds in splitRefund.', undefined, WAIT);
  };

  it('writes from that answer in the reply, with Undo, and posts nothing', async () => {
    await answered(() => JSON.stringify({ reply: 'Found it, it rounds twice.' }));
    type(await replyField(), 'mine');
    pressKey('Draft a reply');
    const field = await replyField();
    await waitFor(() => expect(field).toHaveProperty('value', 'Found it, it rounds twice.'), WAIT);

    expect(document.activeElement).toBe(field);
    expect(prompts.at(-1)).toContain('It rounds in splitRefund.');
    expect(posted).not.toHaveBeenCalled();
    fireEvent.click(button('Undo'));
    expect(field).toHaveProperty('value', 'mine');
  });

  it('is the button that Ask is told to name when I want a reply written', async () => {
    await answered(() => JSON.stringify({ reply: 'Found it.' }));
    const named = /in one sentence that (.+), under the answer, writes one/.exec(prompts[0] ?? '');

    expect(button(named?.[1] ?? 'no button is named')).toHaveProperty('disabled', false);
  });

  it('keeps my words and says why when no draft comes', async () => {
    await answered(() => 'no shape at all');
    type(await replyField(), 'mine');
    pressKey('Draft a reply');

    await screen.findByText('No provider gave a usable answer. Try again.', undefined, WAIT);
    expect(await replyField()).toHaveProperty('value', 'mine');
  });

  it('goes back to the thread from a page of its own', async () => {
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, 390, 900),
    );
    await answered(() => JSON.stringify({ reply: 'Found it.' }));
    pressKey('Draft a reply');

    await waitFor(() => expect(screen.queryByRole('textbox', { name: ASK })).toBeNull(), WAIT);
    const field = await replyField();
    await waitFor(() => expect(field).toHaveProperty('value', 'Found it.'), WAIT);
    expect(document.activeElement).toBe(field);
  });
});

describe('Fido and the column', () => {
  it('take the place of each other, and no words are lost', async () => {
    await draw();
    toggleFido();
    expect(isFidoOpen()).toBe(true);
    type(await openAsk(), QUESTION);
    expect(isFidoOpen()).toBe(false);

    toggleFido();
    await waitFor(() => expect(screen.queryByRole('textbox', { name: ASK })).toBeNull(), WAIT);
    expect(isFidoOpen()).toBe(true);
    expect(await openAsk()).toHaveProperty('value', QUESTION);
  });

  it('let a question finish while Fido is open', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openAsk();
    await askIt(QUESTION);
    await waitFor(() => expect(prompts).toHaveLength(1), WAIT);
    toggleFido();
    late.resolve(answer('Not always.'));

    await waitFor(() => expect(turnsOf(mention.ts)[0]?.status).toBe('done'), WAIT);
    expect(cancelled).not.toHaveBeenCalled();
  });
});

describe('the keys and the focus', () => {
  it('A asks, R replies, and neither fires while I type', async () => {
    await draw();
    press('a', document.body);
    const ask = await askField();
    await waitFor(() => expect(document.activeElement).toBe(ask), WAIT);
    press('r', ask);
    expect(document.activeElement).toBe(ask);

    act(() => ask.blur());
    press('r', document.body);
    const reply = await replyField();
    await waitFor(() => expect(document.activeElement).toBe(reply), WAIT);
    press('a', reply);
    press('e', reply);
    expect(document.activeElement).toBe(reply);
  });

  it('A opens the thread of the chosen row with the column', async () => {
    await draw();
    press('Escape', document.body);
    await screen.findByRole('region', { name: 'Channels' }, WAIT);
    press('j', document.body);
    press('a', document.body);

    const ask = await askField();
    await waitFor(() => expect(document.activeElement).toBe(ask), WAIT);
  });

  it('Escape closes one thing at a time', async () => {
    await draw();
    await openAsk();
    fireEvent.click(await screen.findByRole('button', { name: 'Start a session' }, WAIT));
    await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
    press('Escape');
    await waitFor(
      () => expect(screen.queryByRole('textbox', { name: 'Session goal' })).toBeNull(),
      WAIT,
    );
    await askField();

    const reply = await replyField();
    act(() => reply.focus());
    press('Escape');
    expect(document.activeElement).toBe(document.body);
    await askField();

    press('Escape');
    await waitFor(() => expect(screen.queryByRole('textbox', { name: ASK })).toBeNull(), WAIT);
    await replyField();

    press('Escape', document.body);
    await screen.findByRole('region', { name: 'Channels' }, WAIT);
  });

  it('keeps the focus in Ask after a question, and Enter makes a line in the reply', async () => {
    await draw();
    await openAsk();
    await askIt(QUESTION);
    await screen.findByText('Yes.', undefined, WAIT);
    expect(document.activeElement).toBe(await askField());

    const reply = await replyField();
    type(reply, 'on it');
    expect(press('Enter', reply)).toBe(true);
    expect(posted).not.toHaveBeenCalled();
  });

  it('puts something between the two fields for Tab', async () => {
    await draw();
    await openAsk();
    await askIt(QUESTION);
    await screen.findByText('Yes.', undefined, WAIT);
    const reply = await replyField();
    act(() => reply.focus());
    const stops = [...document.querySelectorAll('textarea, input, button')]
      .filter((stop) => !stop.hasAttribute('disabled'))
      .map((stop) => stop.getAttribute('aria-label') ?? stop.textContent);
    const from = stops.indexOf('Reply in #payments-api');

    expect(stops.slice(from, stops.indexOf(ASK) + 1)).toEqual([
      'Reply in #payments-api',
      'Draft it',
      '#payments-api',
      'Clear',
      'Close',
      'Draft a reply',
      ASK,
    ]);
  });
});

describe('long threads and long names', () => {
  it('keeps thirty messages, five long questions and an answer of 1,500 characters', async () => {
    const replies = Array.from({ length: 29 }, (_, index) =>
      said({ at: 200 + index, by: index % 2 === 0 ? ADA : OMAR, thread: 100 }),
    );
    const head = { ...mention, replyCount: 29, latestReplyTs: replies.at(-1)?.ts ?? '' };
    const long = 'the settlement of Cascadia '.repeat(56).slice(0, 1_500).trim();
    await draw({
      say: () => answer(long),
      channel: readChannel({
        name: LONG_NAME,
        messages: [head],
        threads: [threadOf({ messages: [head, ...replies] })],
      }),
    });
    expect(LONG_NAME).toHaveLength(80);
    screen.getByRole('textbox', { name: `Reply in #${LONG_NAME}` });
    await openAsk();
    for (const index of [1, 2, 3, 4, 5]) {
      await askIt(`${index} ${'who checked every step of the export '.repeat(8)}`);
      await waitFor(() => expect(screen.getAllByText(long)).toHaveLength(index), WAIT);
    }

    const list = screen.getByRole('list', { name: 'Questions about this thread' });
    expect(within(list).getAllByRole('listitem')).toHaveLength(5);
    expect(within(list).getAllByRole('button', { name: 'Draft a reply' })).toHaveLength(5);
    nothingPosted();
  });

  it('names the two fields by where their words go', async () => {
    await draw();
    const ask = await openAsk();
    const reply = await replyField();

    expect(reply.getAttribute('aria-label')).toBe('Reply in #payments-api');
    expect(ask.getAttribute('aria-label')).toBe('Ask, only you see it');
    expect(within(screen.getByRole('region', { name: 'Reply' })).queryAllByRole('textbox')).toEqual(
      [reply],
    );
    const column = screen.getByRole('complementary', { name: 'Only you see this' });
    expect(within(column).queryAllByRole('textbox')).toEqual([ask]);
  });

  it('keeps the cursor in the reply after a send, with the column open', async () => {
    posted.mockReturnValue({
      ...said({ at: 7_000, by: ME, text: 'on it', thread: 100 }),
      botId: null,
    });
    await draw();
    await openAsk();
    const field = await replyField();
    act(() => field.focus());
    type(field, 'on it');
    pressShortcut({ id: 'composer.submit', target: field });

    await waitFor(() => expect(field).toHaveProperty('value', ''), WAIT);
    await pause();
    expect(document.activeElement).toBe(field);
    expect(posted).toHaveBeenCalledTimes(1);
    await askField();
  });
});
