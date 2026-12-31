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
import { isTextEntryTarget } from '../../../../shared/keyboard/isTypingTarget';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { deferred } from '../../../integrations/testing/deferred';
import { remembered } from '../../../tracker-create/remembered/remembered';
import { taskAnswers } from '../../../tracker-create/testing/taskAnswers';
import { taskBindingOf } from '../../../tracker-create/testing/taskBindingOf';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { ADA, ME, nowAt, reachOf, said, threadOf } from '../../rows/testing/teamFixtures';
import {
  NOW,
  PERSON,
  mention,
  readChannel,
  stubSlack,
  threads,
  type Handlers,
} from './testing/teamPageStory';
import { TeamPage } from './index';

type Say = () => string | Promise<string>;

type DrawParams = {
  readonly say?: Say;
  readonly handlers?: Handlers;
  readonly channel?: TeamChannel;
};

const WAIT = { timeout: 3_000 };
const ASK = 'Ask, only you see it';
const REFUND = /^Open Ada.*refund/;
const EXPORT = /^Open Omar.*export/;
const WORDS = ['really', 'else', 'yes'];

const posted = vi.fn();
let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let width = 1_440;
let resize: () => void = () => undefined;

const answer = (text: string) => JSON.stringify({ answer: text, check: null });
const taskDraft = () => JSON.stringify({ title: 'Round refunds', text: 'One cent off.' });
const forever = () => new Promise<string>(() => undefined);

const draw = async ({
  say = () => answer('Yes.'),
  handlers = {},
  channel = threads(),
}: DrawParams = {}) => {
  useAppStore.setState(connectedAnthropicState());
  stubSlack({
    channels: [channel],
    handlers: {
      ...taskAnswers,
      slack_post_reply: posted,
      summarize_cancel: () => undefined,
      summarize_session: async () => {
        const result = await say();
        const stdout = JSON.stringify({ type: 'result', subtype: 'success', result });
        return { stdout, stderr: '', exitCode: 0 };
      },
      ...handlers,
    },
  });
  useAppStore.setState({
    workspaceIntegrations: {
      [workspaceId]: [
        aSlackBinding({
          workspaceId,
          config: { followedChannels: [{ id: 'C1', name: 'payments-api' }] },
        }),
        taskBindingOf({ workspaceId, provider: 'linear' }),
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

const replyField = () =>
  screen.findByRole('textbox', { name: 'Reply in #payments-api', hidden: true }, WAIT);
const askField = () => screen.findByRole('textbox', { name: ASK }, WAIT);
const askButton = () => screen.findByRole('button', { name: new RegExp(`^${ASK}`) }, WAIT);
const button = (name: string | RegExp) => screen.getByRole('button', { name });
const type = (target: Element, value: string) => fireEvent.change(target, { target: { value } });
const focused = () => document.activeElement ?? document.body;
const press = (key: string) =>
  fireEvent.keyDown(focused(), { key, code: key.length === 1 ? `Key${key.toUpperCase()}` : key });
const typeWord = async (word: string) => {
  for (const letter of word) {
    const target = focused();
    const isFree = press(letter);
    if (isFree && isTextEntryTarget(target) && 'value' in target) {
      type(target, `${String(target.value)}${letter}`);
    }
    await act(async () => undefined);
  }
};
const openAsk = async () => {
  fireEvent.click(await askButton());
  const field = await askField();
  await waitFor(() => expect(focused()).toBe(field), WAIT);
  return field;
};
const askIt = async (question: string) => {
  type(await askField(), question);
  press('Enter');
};
const pressStop = async () => {
  const stop = await screen.findByRole('button', { name: 'Stop' }, WAIT);
  act(() => stop.focus());
  fireEvent.click(stop);
};
const closedAsk = () =>
  waitFor(() => expect(screen.queryByRole('textbox', { name: ASK })).toBeNull(), WAIT);
const isOpenOn = (name: RegExp) =>
  button(name).closest('li')?.querySelector('[aria-current]') !== null;
const pause = () => act(() => new Promise<void>((resolve) => setTimeout(resolve, 50)));
const place = () => ({ workspaceId, channelId: 'C1', threadTs: mention.ts });
const replyText = () => useAppStore.getState().teamReplies[teamThreadKeyOf(place())]?.text ?? '';
const openTask = async () => {
  await openAsk();
  fireEvent.click(await screen.findByRole('button', { name: 'Create a task' }, WAIT));
  return screen.findByRole('textbox', { name: 'Title' }, WAIT);
};
const openGoal = async () => {
  await openAsk();
  fireEvent.click(await screen.findByRole('button', { name: 'Start a session' }, WAIT));
  return screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
};
const makeTask = async () => {
  await openTask();
  await screen.findByText(/^Draft by Claude/, undefined, WAIT);
  fireEvent.click(await screen.findByRole('combobox', { name: 'Team' }, WAIT));
  fireEvent.click(await screen.findByRole('option', { name: 'Ledger' }, WAIT));
  const create = await screen.findByRole('button', { name: 'Create in Linear' }, WAIT);
  await waitFor(() => expect(create).toHaveProperty('disabled', false), WAIT);
  fireEvent.click(create);
  await screen.findByText('LED-12 is created', undefined, WAIT);
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  vi.spyOn(document, 'hasFocus').mockReturnValue(true);
  width = 1_440;
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(
    () => new DOMRect(0, 0, width, 900),
  );
  resize = () => void document.dispatchEvent(new Event('transitionend'));
  posted.mockReset();
  remembered.clear();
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
])('the rest of a sentence, %s', (_, at) => {
  beforeEach(() => {
    width = at;
  });

  it.each(WORDS)('goes nowhere after Escape in Ask: %s', async (word) => {
    await draw();
    type(await openAsk(), 'is this');
    press('Escape');
    await closedAsk();
    await waitFor(async () => expect(focused()).toBe(await askButton()), WAIT);
    await typeWord(word);

    expect(isOpenOn(REFUND)).toBe(true);
    expect(replyText()).toBe('');
    expect(useAppStore.getState().teamAsides[teamThreadKeyOf(place())]?.question).toBe('is this');
  });

  it.each(WORDS)('goes to Ask after Stop: %s', async (word) => {
    await draw({ say: forever });
    await openAsk();
    await askIt('is this');
    await pressStop();
    const field = await askField();
    await waitFor(() => expect(field).toHaveProperty('value', 'is this'), WAIT);
    await waitFor(() => expect(focused()).toBe(field), WAIT);
    await typeWord(word);

    expect(field).toHaveProperty('value', `is this${word}`);
    expect(isOpenOn(REFUND)).toBe(true);
    expect(replyText()).toBe('');
  });

  it.each(WORDS)('goes to the form that was kept, after the key A: %s', async (word) => {
    await draw({ say: taskDraft });
    await openTask();
    fireEvent.click(button(at > 720 ? 'Close' : '#payments-api'));
    const ask = await askButton();
    await waitFor(() => expect(focused()).toBe(ask), WAIT);
    act(() => ask.blur());
    press('a');
    const title = await screen.findByRole('textbox', { name: 'Title' }, WAIT);
    await waitFor(() => expect(focused()).toBe(title), WAIT);
    type(title, '');
    await typeWord(word);

    expect(title).toHaveProperty('value', word);
    expect(isOpenOn(REFUND)).toBe(true);
  });

  it.each(WORDS)('goes nowhere after Escape in a task with words: %s', async (word) => {
    await draw({ say: taskDraft });
    const title = await openTask();
    await waitFor(() => expect(focused()).toBe(title), WAIT);
    type(title, 'is this');
    press('Escape');
    expect(focused()).toBe(document.body);
    await typeWord(word);

    expect(title.isConnected).toBe(true);
    expect(title).toHaveProperty('value', 'is this');
    expect(isOpenOn(REFUND)).toBe(true);
    expect(replyText()).toBe('');
  });

  it.each(['Escape', 'Tab', 'ArrowLeft'])('is over in a task after %s', async (key) => {
    await draw({ say: taskDraft });
    const title = await openTask();
    await waitFor(() => expect(focused()).toBe(title), WAIT);
    type(title, 'is this');
    press('Escape');
    press('e');
    await pause();
    expect(isOpenOn(REFUND)).toBe(true);
    press(key);
    press('e');

    await waitFor(() => expect(isOpenOn(EXPORT)).toBe(true), WAIT);
  });

  it.each(WORDS)('goes nowhere after Escape in a session goal with words: %s', async (word) => {
    await draw();
    const goal = await openGoal();
    await waitFor(() => expect(focused()).toBe(goal), WAIT);
    type(goal, 'is this');
    press('Escape');
    expect(focused()).toBe(document.body);
    await typeWord(word);

    expect(goal.isConnected).toBe(true);
    expect(goal).toHaveProperty('value', 'is this');
    expect(isOpenOn(REFUND)).toBe(true);
    expect(replyText()).toBe('');
  });

  it('keeps the goal of a session through Escape, and when you come back to it', async () => {
    await draw();
    const goal = await openGoal();
    await waitFor(() => expect(focused()).toBe(goal), WAIT);
    type(goal, 'is this');
    press('Escape');
    press('Escape');
    fireEvent.click(button(at > 720 ? 'Close' : '#payments-api'));
    const ask = await askButton();
    await waitFor(() => expect(focused()).toBe(ask), WAIT);
    fireEvent.click(ask);
    const kept = await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);

    expect(kept).toHaveProperty('value', 'is this');
    await waitFor(() => expect(focused()).toBe(kept), WAIT);
  });

  it('closes a session form nobody typed in, and Escape goes back to Ask', async () => {
    await draw();
    const goal = await openGoal();
    await waitFor(() => expect(focused()).toBe(goal), WAIT);
    press('Escape');
    const ask = await askField();
    await waitFor(() => expect(focused()).toBe(ask), WAIT);
    await typeWord('else');

    expect(ask).toHaveProperty('value', 'else');
    expect(isOpenOn(REFUND)).toBe(true);
  });

  it.each(WORDS)('goes nowhere after Escape in a reply with words: %s', async (word) => {
    await draw();
    const field = await replyField();
    act(() => field.focus());
    type(field, 'is this');
    press('Escape');
    expect(focused()).toBe(document.body);
    await typeWord(word);

    expect(isOpenOn(REFUND)).toBe(true);
    expect(replyText()).toBe('is this');
    expect(screen.queryByRole('textbox', { name: ASK })).toBeNull();
  });

  it('is over at once when the reply is empty: Escape, Done', async () => {
    await draw();
    const field = await replyField();
    act(() => field.focus());
    press('Escape');
    press('e');

    await waitFor(() => expect(isOpenOn(EXPORT)).toBe(true), WAIT);
  });

  it('is over at once when Ask is empty: read the answer, Escape, Done', async () => {
    await draw();
    await openAsk();
    await askIt('is this slow');
    await screen.findByText('Yes.', undefined, WAIT);
    press('Escape');
    await closedAsk();
    press('e');

    await waitFor(() => expect(isOpenOn(EXPORT)).toBe(true), WAIT);
  });

  it.each(['Tab', 'ArrowLeft', 'click'])('is over after %s', async (way) => {
    await draw();
    type(await openAsk(), 'is this');
    press('Escape');
    await closedAsk();
    press('r');
    expect(focused()).not.toBe(await replyField());
    if (way === 'click') {
      fireEvent.pointerDown(document.body);
    }
    if (way !== 'click') {
      press(way);
    }
    press('r');

    await waitFor(async () => expect(focused()).toBe(await replyField()), WAIT);
  });
});

describe('the words after a send', () => {
  const landed = () => ({
    ...said({ at: 7_000, by: ME, text: 'on it', thread: 100 }),
    botId: null,
  });
  const write = async () => {
    const field = await replyField();
    act(() => field.focus());
    type(field, 'on it');
    return field;
  };
  const submit = () => pressShortcut({ id: 'composer.submit', target: focused() });
  const isSending = async () =>
    waitFor(async () => expect(await replyField()).toHaveProperty('readOnly', true), WAIT);
  const isSent = async () => {
    await waitFor(() => expect(replyText()).toBe(''), WAIT);
    await pause();
  };

  it('go in the reply, and Done is Escape and E once it is empty', async () => {
    posted.mockReturnValue(landed());
    await draw();
    const field = await write();
    submit();
    await isSent();
    await typeWord('else');

    expect(field).toHaveProperty('value', 'else');
    expect(isOpenOn(REFUND)).toBe(true);
    type(field, '');
    press('Escape');
    press('e');
    await waitFor(() => expect(isOpenOn(EXPORT)).toBe(true), WAIT);
  });

  it('go in the reply when its button sent it', async () => {
    posted.mockReturnValue(landed());
    await draw();
    const field = await write();
    const send = button('Send to #payments-api');
    act(() => send.focus());
    fireEvent.click(send);
    await isSent();
    await typeWord('else');

    expect(field).toHaveProperty('value', 'else');
    expect(isOpenOn(REFUND)).toBe(true);
  });

  it('stay in Ask when I went there meanwhile', async () => {
    const late = deferred<unknown>();
    posted.mockReturnValue(late.promise);
    await draw();
    await openAsk();
    await write();
    submit();
    await isSending();
    const ask = await askField();
    act(() => ask.focus());
    late.resolve(landed());
    await isSent();

    expect(focused()).toBe(ask);
  });

  it('find no field when I left it with Escape meanwhile', async () => {
    const late = deferred<unknown>();
    posted.mockReturnValue(late.promise);
    await draw();
    await write();
    submit();
    await isSending();
    press('Escape');
    late.resolve(landed());
    await isSent();

    expect(focused()).toBe(document.body);
  });

  it('find no field when I opened another thread meanwhile', async () => {
    const late = deferred<unknown>();
    posted.mockReturnValue(late.promise);
    await draw();
    await write();
    fireEvent.click(button('Send to #payments-api'));
    await isSending();
    fireEvent.click(button(EXPORT));
    await waitFor(() => expect(isOpenOn(EXPORT)).toBe(true), WAIT);
    const before = focused();
    late.resolve(landed());
    await isSent();

    expect(focused()).toBe(before);
    expect(before).not.toBe(await replyField());
  });

  it('move nothing when another part of the app sent the reply', async () => {
    posted.mockReturnValue(landed());
    await draw();
    const field = await write();
    act(() => field.blur());
    await act(async () => {
      await useAppStore.getState().sendTeamReply(place());
    });
    await isSent();

    expect(focused()).toBe(document.body);
  });
});

describe('the rest of a word searched for', () => {
  it.each(WORDS)('does nothing to the rows after Escape: %s', async (word) => {
    await draw();
    press('Escape');
    await screen.findByRole('region', { name: 'Channels' }, WAIT);
    press('/');
    const search = await screen.findByRole('searchbox', { name: /^Search threads/ }, WAIT);
    act(() => search.focus());
    type(search, 'refund');
    const marks = () => useAppStore.getState().teamFeeds[workspaceId]?.marks ?? [];
    const before = marks();
    press('Escape');
    await waitFor(() => expect(search.isConnected).toBe(false), WAIT);
    await typeWord(word);
    await pause();

    expect(button(REFUND).isConnected).toBe(true);
    expect(screen.queryByRole('article')).toBeNull();
    expect(marks()).toEqual(before);
  });
});

describe('what takes the place of a thing that goes', () => {
  it('is Ask when a form is closed with a click', async () => {
    await draw();
    await openTask();
    const discard = button('Discard');
    act(() => discard.focus());
    fireEvent.click(discard);

    await waitFor(async () => expect(focused()).toBe(await askField()), WAIT);
  });

  it('is Ask when a failed question is asked again', async () => {
    let round = 0;
    await draw({
      say: () => {
        round += 1;
        return round < 3 ? 'no shape at all' : forever();
      },
    });
    await openAsk();
    await askIt('is this slow');
    const retry = await screen.findByRole('button', { name: 'Retry' }, WAIT);
    round = 3;
    act(() => retry.focus());
    fireEvent.click(retry);

    await waitFor(async () => expect(focused()).toBe(await askField()), WAIT);
  });

  it('is the reply when a link is shared in the thread', async () => {
    await draw({ say: taskDraft });
    await makeTask();
    const share = button('Share it in the thread');
    act(() => share.focus());
    fireEvent.click(share);
    await askField();
    await pause();

    expect(focused()).toBe(await replyField());
    expect(replyText()).toContain('LED-12');
  });

  it('is the reply when the window gets narrow under it', async () => {
    await draw();
    type(await openAsk(), 'is this');
    const field = await replyField();
    act(() => field.focus());
    type(field, 'on it');
    width = 390;
    act(resize);
    await closedAsk();

    await waitFor(() => expect(focused()).toBe(field), WAIT);
    expect(field).toHaveProperty('value', 'on it');
  });
});

describe('a thing that comes late', () => {
  it('is dropped when it is the column of an A pressed before the thread was read', async () => {
    const answered = said({ at: 200, by: ADA, thread: 100 });
    const head = { ...mention, replyCount: 1, latestReplyTs: answered.ts };
    const unread = readChannel({ messages: [head], threads: [] });
    let channel = unread;
    await draw({
      channel: unread,
      handlers: {
        slack_snapshot: () => ({
          ...PERSON,
          ...reachOf(),
          channels: [channel],
          threadFailures: [],
        }),
      },
    });
    press('a');
    const field = await replyField();
    act(() => field.focus());
    await typeWord('on');
    channel = readChannel({
      messages: [head],
      threads: [threadOf({ messages: [head, answered] })],
    });
    useAppStore.getState().lookAtTeamAgain({ workspaceId });
    await askButton();
    await typeWord('it');

    expect(focused()).toBe(field);
    expect(field).toHaveProperty('value', 'onit');
    expect(screen.queryByRole('textbox', { name: ASK })).toBeNull();
  });

  it('leaves the reply alone when the column opens after a late read', async () => {
    const link = deferred<string>();
    await draw({ handlers: { slack_get_permalink: () => link.promise } });
    await openAsk();
    fireEvent.click(await screen.findByRole('button', { name: 'Create a task' }, WAIT));
    const field = await replyField();
    act(() => field.focus());
    link.resolve('https://harborline.slack.com/archives/C1/p1');
    await screen.findByRole('textbox', { name: 'Title' }, WAIT);
    await pause();

    expect(focused()).toBe(field);
  });

  it('opens the reply under 720 when Fido was asked for one and Ask is empty', async () => {
    width = 390;
    await draw({ say: () => JSON.stringify({ reply: 'It lands Thursday.' }) });
    await openAsk();
    act(() => useAppStore.getState().askTeamDraft({ ...place(), goal: 'Thursday' }));
    await closedAsk();

    const field = await replyField();
    await waitFor(() => expect(field).toHaveProperty('value', 'It lands Thursday.'), WAIT);
    expect(focused()).toBe(field);
  });

  it('stays on the private page while a question is typed there', async () => {
    width = 390;
    await draw({ say: () => JSON.stringify({ reply: 'It lands Thursday.' }) });
    const field = await openAsk();
    type(field, 'is this');
    act(() => useAppStore.getState().askTeamDraft({ ...place(), goal: 'Thursday' }));
    await waitFor(() => expect(replyText()).toBe('It lands Thursday.'), WAIT);

    expect(focused()).toBe(field);
  });
});

describe('R on a row whose column was left open', () => {
  it('shows the reply under 720', async () => {
    width = 390;
    await draw();
    press('Escape');
    press('Escape');
    await screen.findByRole('region', { name: 'Channels' }, WAIT);
    act(() =>
      useAppStore.getState().putTeamAside({ ...place(), isOpen: true, question: 'is this' }),
    );
    press('j');
    press('r');

    await waitFor(async () => expect(focused()).toBe(await replyField()), WAIT);
    await closedAsk();
  });
});

describe('what the column says and counts', () => {
  it('says once that an answer came, in a status that stays', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openAsk();
    const column = within(screen.getByRole('complementary', { name: 'Only you see this' }));
    const status = column.getAllByRole('status').find((node) => node.textContent === '');
    expect(status).toBeDefined();
    await askIt('is this slow');
    late.resolve(answer('Yes.'));
    await screen.findByText('Yes.', undefined, WAIT);

    await waitFor(() => expect(status?.textContent).toBe('Answer ready'), WAIT);
    expect(status?.isConnected).toBe(true);
  });

  it('gives Send its colour back once the task is made', async () => {
    await draw({ say: taskDraft });
    type(await replyField(), 'on it');
    const send = () => button('Send to #payments-api').className;
    const filled = send();
    await makeTask();

    expect(send()).toBe(filled);
  });

  it('keeps an answer unseen while it is out of view', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openAsk();
    await askIt('is this slow');
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function box(
      this: HTMLElement,
    ) {
      const isTurnPart = this.parentElement?.hasAttribute('data-aside-turn') === true;
      return new DOMRect(0, isTurnPart ? 2_000 : 0, width, isTurnPart ? 40 : 900);
    });
    const viewport = screen
      .getByRole('list', { name: 'Questions about this thread' })
      .closest('[data-scroll-viewport]');
    fireEvent.scroll(viewport ?? document.body);
    late.resolve(answer('Yes.'));
    await screen.findByText('Yes.', undefined, WAIT);
    await pause();
    const seen = () => useAppStore.getState().teamAsides[teamThreadKeyOf(place())]?.seen ?? [];
    expect(seen()).toHaveLength(0);

    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, width, 900),
    );
    fireEvent.scroll(viewport ?? document.body);
    await waitFor(() => expect(seen()).toHaveLength(1), WAIT);
  });
});
