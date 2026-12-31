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
import { shortcutGlyphs } from '../../../../shared/keyboard/registry';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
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
import { openLinkOrThrow } from '../../../open/openLinkOrThrow';
import {
  ADA,
  ME,
  OMAR,
  nowAt,
  reachOf,
  said,
  threadOf,
  tsAt,
} from '../../rows/testing/teamFixtures';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { newThreadTurn } from '../../work/newThreadTurn';
import {
  NOW,
  PERSON,
  chatter,
  mention,
  readChannel,
  second,
  stubSlack,
  type DrawParams,
} from './testing/teamPageStory';
import { TeamPage } from './index';

const WAIT = { timeout: 10_000 };
const build = said({ at: 40, by: OMAR, text: 'build is green' });
const slow = said({ at: 20, by: ADA, text: 'export is slow' });
const WAITING = 'Open Ada, Named you: can you look at the refund?';
const LOST = { channelId: 'C1', threadTs: tsAt({ at: 5 }) };
const DEPLOY = { channelId: 'C1', threadTs: chatter.ts };

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const draw = ({ asked = null, ...stub }: DrawParams) => {
  stubSlack(stub);
  useAppStore.setState({
    workspaceIntegrations: {
      [workspaceId]: [
        aSlackBinding({
          workspaceId,
          config: { followedChannels: [{ id: 'C1', name: 'payments-api' }] },
        }),
      ],
    },
  });
  return render(
    <ToastProvider>
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={asked} />
    </ToastProvider>,
  );
};

const channel = (): TeamChannel =>
  readChannel({
    messages: [mention, chatter, build, slow],
    threads: [mention, chatter, build, slow].map((message) => threadOf({ messages: [message] })),
  });

const list = (name: string) => within(screen.getByRole('region', { name }));
const labels = () =>
  list('#payments-api')
    .queryAllByRole('button', { name: /^Open / })
    .map((button) => button.getAttribute('aria-label'));
const reader = () => screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);
const press = (key: string, target: Element = document.body) =>
  fireEvent.keyDown(target, { key, code: `Key${key.toUpperCase()}` });
const arrive = (next: TeamChannel) =>
  act(() =>
    useAppStore.getState().applySlackSnapshot({
      workspaceId,
      channelId: 'C1',
      snapshot: { ...PERSON, ...reachOf(), threadFailures: [], channels: [next] },
    }),
  );

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  vi.mocked(openLinkOrThrow).mockClear();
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

describe('the list beside a thread', () => {
  it('has the newest thread on top and never counts them', async () => {
    draw({ channels: [channel()], asked: DEPLOY });
    await reader();

    await waitFor(
      () =>
        expect(labels()).toEqual([
          WAITING,
          'Open Omar: deploy is out',
          'Open Omar: build is green',
          'Open Ada: export is slow',
        ]),
      WAIT,
    );
    expect(screen.queryByText(/^\d+ of \d+$/)).toBeNull();
  });

  it('moves no row while one is open, and puts a new thread on top', async () => {
    draw({ channels: [channel()], asked: DEPLOY });
    await reader();
    await waitFor(() => expect(labels()).toHaveLength(4), WAIT);
    const answer = said({ at: 7_000, by: ADA, thread: 20, text: 'fixed now' });
    const answered = { ...slow, replyCount: 1, latestReplyTs: answer.ts };
    const fresh = said({ at: 7_100, by: ADA, text: 'release is cut' });
    const messages = [fresh, mention, chatter, build, answered];

    await arrive(
      readChannel({
        revision: 2,
        messages,
        threads: messages.map((message) =>
          threadOf({ messages: message === answered ? [answered, answer] : [message] }),
        ),
      }),
    );

    await waitFor(
      () =>
        expect(labels()).toEqual([
          'Open Ada: release is cut',
          WAITING,
          'Open Omar: deploy is out',
          'Open Omar: build is green',
          'Open Ada: export is slow',
        ]),
      WAIT,
    );
  });

  it('says what waits for me with the word of the page', async () => {
    draw({ channels: [channel()] });
    const waiting = within(await screen.findByRole('region', { name: 'For you' }, WAIT));
    waiting.getByText('Named you');
    fireEvent.click(waiting.getByRole('button', { name: /^Open Ada in #payments-api/ }));
    await reader();

    list('For you').getByText('Named you');
    list('For you').getByRole('button', { name: /^Open Ada, Named you: / });
  });

  it('puts a new mention first in For you, and keeps it there', async () => {
    const waiting = [mention, second];
    const feedOf = (messages: typeof waiting) => ({
      messages,
      threads: messages.map((message) => threadOf({ messages: [message] })),
    });
    draw({ channels: [readChannel(feedOf(waiting))] });
    const forYou = within(await screen.findByRole('region', { name: 'For you' }, WAIT));
    fireEvent.click(forYou.getByRole('button', { name: /^Open Omar in #payments-api/ }));
    await reader();
    const fresh = said({ at: 7_100, by: OMAR, text: `<@${ME}> is it out?` });
    const newer = said({ at: 7_150, by: ADA, text: `<@${ME}> who is on call?` });
    const names = () =>
      list('For you')
        .getAllByRole('button', { name: /^Open / })
        .map((button) => button.getAttribute('aria-label'));

    await arrive(readChannel({ revision: 2, ...feedOf([fresh, ...waiting]) }));
    await waitFor(() => expect(names()).toHaveLength(3), WAIT);
    await arrive(readChannel({ revision: 3, ...feedOf([newer, fresh, ...waiting]) }));

    await waitFor(
      () =>
        expect(names()).toEqual([
          'Open Ada, Named you: who is on call?',
          'Open Omar, Named you: is it out?',
          WAITING,
          'Open Omar, Named you: is the export safe?',
        ]),
      WAIT,
    );
  });

  it('says that a channel has no recent thread, once all is read', async () => {
    draw({ channels: [readChannel()], asked: LOST });

    await waitFor(() => list('#payments-api').getByText('No recent threads here.'), WAIT);
  });
});

describe('the list and the column', () => {
  const ASK = 'Ask, only you see it';
  const askField = () => screen.findByRole('textbox', { name: ASK }, WAIT);
  const openWith = async (width: number) => {
    useAppStore.setState(connectedAnthropicState());
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue(
      new DOMRect(0, 0, width, 900),
    );
    draw({ channels: [channel()], asked: DEPLOY });
    await reader();
    await waitFor(() => expect(labels()).toHaveLength(4), WAIT);
    press('a');
    await askField();
  };
  const closeColumn = async () => {
    const shown = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    fireEvent.click(screen.getByRole('button', { name: 'Close' }));
    await waitFor(() => expect(screen.queryByRole('textbox', { name: ASK })).toBeNull(), WAIT);
    return shown.mock.contexts.map((row) =>
      row instanceof HTMLElement ? row.dataset.teamRow : null,
    );
  };

  it('bring the open row on screen when the list comes back', async () => {
    await openWith(1_000);
    press('j');
    await waitFor(() => list('#payments-api').getByRole('button', { current: true }), WAIT);
    press('a');
    await askField();

    expect(await closeColumn()).toEqual([`C1:${build.ts}`]);
  });

  it('move nothing when the list was there all the time', async () => {
    await openWith(1_440);

    expect(await closeColumn()).toEqual([]);
  });

  it('keep the order of the rows while the column opens and closes', async () => {
    await openWith(1_000);
    const answer = said({ at: 7_000, by: ADA, thread: 20, text: 'fixed now' });
    const answered = { ...slow, replyCount: 1, latestReplyTs: answer.ts };
    const messages = [mention, chatter, build, answered];
    await arrive(
      readChannel({
        revision: 2,
        messages,
        threads: messages.map((message) =>
          threadOf({ messages: message === answered ? [answered, answer] : [message] }),
        ),
      }),
    );
    await closeColumn();

    expect(labels().at(-1)).toBe('Open Ada: export is slow');
  });
});

describe('the keys beside a thread', () => {
  it('open what I asked about a thread that has no row', async () => {
    draw({ channels: [channel()], asked: LOST });
    await screen.findByRole('button', { name: 'Open in Slack' }, WAIT);
    act(() =>
      useAppStore.setState({
        teamChats: {
          [teamThreadKeyOf({ workspaceId, ...LOST })]: [
            {
              ...newThreadTurn({ id: 'asked', question: 'is it still slow' }),
              status: 'done',
              answer: 'Not any more.',
            },
          ],
        },
      }),
    );
    press('a');

    await screen.findByText('Not any more.', undefined, WAIT);
  });

  it('show R on the reply until I write in it', async () => {
    draw({ channels: [channel()], asked: DEPLOY });
    const field = await screen.findByRole('textbox', { name: 'Reply in #payments-api' }, WAIT);
    fireEvent.mouseOver(field);
    const tip = within(await screen.findByRole('tooltip', undefined, WAIT));
    tip.getByText(shortcutGlyphs('list.reply'));

    act(() => field.focus());
    await waitFor(() => expect(screen.queryByRole('tooltip')).toBeNull(), WAIT);
  });

  it('open in Slack a thread that has no row', async () => {
    draw({ channels: [channel()], asked: LOST });
    await screen.findByRole('button', { name: 'Open in Slack' }, WAIT);
    press('o');

    await waitFor(() => expect(openLinkOrThrow).toHaveBeenCalledTimes(1), WAIT);
  });

  it('do nothing while I write', async () => {
    draw({ channels: [channel()], asked: DEPLOY });
    await reader();
    await waitFor(() => expect(labels()).toHaveLength(4), WAIT);
    press('r');
    const field = await screen.findByRole('textbox', { name: 'Reply in #payments-api' }, WAIT);
    ['r', 'e', 'l', 'j', 'k', 'o'].forEach((key) => press(key, field));
    await act(async () => undefined);

    expect(openLinkOrThrow).not.toHaveBeenCalled();
    expect(labels()).toHaveLength(4);
    expect(
      list('#payments-api')
        .getByRole('button', { name: 'Open Omar: deploy is out' })
        .getAttribute('aria-current'),
    ).toBe('true');
  });
});

describe('the page of Team', () => {
  it('brings the row of the cursor on screen', async () => {
    const shown = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    draw({ channels: [channel()] });
    await screen.findByRole('region', { name: 'For you' }, WAIT);
    press('j');

    await waitFor(
      () =>
        expect(
          shown.mock.contexts.map((row) =>
            row instanceof HTMLElement ? row.dataset.teamRow : null,
          ),
        ).toContain(`C1:${mention.ts}`),
      WAIT,
    );
  });

  it('goes back to the thread I left, and its keys act on it', async () => {
    const shown = vi.spyOn(Element.prototype, 'scrollIntoView').mockImplementation(() => undefined);
    const link = vi.fn((_args: unknown) => 'https://harborline.slack.com/archives/C1/p1');
    draw({ channels: [channel()], handlers: { slack_get_permalink: link } });
    await screen.findByRole('region', { name: 'For you' }, WAIT);
    press('j');
    fireEvent.click(screen.getByRole('button', { name: /^Open Omar: build is green/ }));
    await reader();
    shown.mockClear();
    fireEvent.keyDown(document.body, { key: 'Escape', code: 'Escape' });
    await screen.findByRole('region', { name: 'For you' }, WAIT);

    expect(
      shown.mock.contexts.map((row) => (row instanceof HTMLElement ? row.dataset.teamRow : null)),
    ).toEqual([`C1:${build.ts}`]);
    press('o');
    await waitFor(() => expect(openLinkOrThrow).toHaveBeenCalledTimes(1), WAIT);
    expect(link.mock.calls).toEqual([[expect.objectContaining({ messageTs: build.ts })]]);
  });

  it('opens the Slack account from one button', async () => {
    draw({ channels: [channel()] });
    fireEvent.click(await screen.findByRole('button', { name: 'Slack account' }, WAIT));

    expect(useAppStore.getState().appStudio).toEqual({
      kind: 'connections',
      focus: { kind: 'tool', tool: 'slack' },
    });
    expect(screen.queryByRole('button', { name: 'Choose channels' })).toBeNull();
  });
});
