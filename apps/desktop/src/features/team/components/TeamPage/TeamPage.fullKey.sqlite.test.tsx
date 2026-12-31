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

import { cleanup, fireEvent, screen, waitFor, within, render } from '@testing-library/react';
import { upsertIntegrationCredential, insertWorkspace } from '@goodboy/db';
import { brandId, type IsoDateTime, type WorkspaceId } from '@goodboy/types';
import { nextSessionId, nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamFeed } from '../../../../app/components/TeamFeed';
import { UndoToastBridge } from '../../../../app/components/UndoToastBridge';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStorySession,
  connectedAnthropicState,
  importStore,
  storySqlite,
  type StoryStore,
  buildStoryWorkspace,
  openStorySqlite,
  resetStoryStore,
} from '../../../../store/storyHarness';
import { loadOutsideGoal } from '../../../../store/runtime/outsideText/loadOutsideGoal';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { ADA, ME, OMAR, nowAt, said, threadOf } from '../../rows/testing/teamFixtures';
import type { TeamChannel, TeamMessage } from '../../rows/teamSnapshot';
import {
  NOW,
  chatter,
  mention,
  readChannel,
  threads,
  type DrawParams,
  stubSlack,
} from './testing/teamPageStory';
import { TeamPage } from './index';

const WAIT = { timeout: 10_000 };

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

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
const openAside = async () =>
  fireEvent.click(await screen.findByRole('button', { name: 'Ask, only you see it' }, WAIT));
const reader = () => screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);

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

describe('Team with a key that reads more', () => {
  const FULL = {
    rights: {
      canReadPrivate: true,
      canReadDirect: true,
      canReadGroupTalks: true,
      canReadMyGroups: true,
      canReply: true,
      canReact: true,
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

  it('shows the text of a private thread before a session, and sends it to nobody', async () => {
    const asked = vi.fn();
    useAppStore.setState(connectedAnthropicState());
    draw({
      channels: [{ ...threads(), kind: 'private' }],
      reach: FULL,
      handlers: { summarize_session: asked },
    });
    await openRow(/^Open Ada in #payments-api.*refund/);

    await reader();
    await openAside();
    fireEvent.click(await screen.findByRole('button', { name: 'Start a session' }, WAIT));

    const goal = await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
    expect(goal).toHaveProperty('value', 'Slack thread\n\nAda: @Robin can you look at the refund?');
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(asked).not.toHaveBeenCalled();
    expect(useAppStore.getState().sessions).toEqual([]);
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

  it('answers a direct message outside a thread', async () => {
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
    fireEvent.change(await screen.findByRole('textbox', { name: 'Reply to Ada' }, WAIT), {
      target: { value: 'on it' },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Send to Ada' }));
    await waitFor(
      () => expect(posted).toHaveBeenCalledWith(expect.objectContaining({ threadTs: '0' })),
      WAIT,
    );
  });

  type LinkParams = { readonly externalId: string; readonly count: number };

  const linkSessions = ({ externalId, count }: LinkParams) => {
    const sessions = Array.from({ length: count }, (_, index) =>
      buildStorySession({
        id: nextSessionId(),
        workspaceId,
        goal: `Work ${index + 1}`,
        createdAt: brandId<IsoDateTime>({ value: `2026-12-${10 + index}T09:00:00.000Z` }),
      }),
    );
    useAppStore.setState({
      sessions,
      sessionExternalTasks: Object.fromEntries(
        sessions.map(({ id, createdAt }) => [
          id,
          [
            {
              sessionId: id,
              provider: 'slack',
              externalId,
              identifier: 'Ada',
              url: '',
              title: 'Messages with Ada',
              createdAt,
            },
          ],
        ]),
      ),
    });
  };
  const openTalk = async () => {
    draw({
      channels: [readChannel(), talkOf(0, said({ at: 300, by: ADA, text: 'lunch?' }))],
      reach: FULL,
    });
    await openRow(/^Open Ada/);
    await screen.findByRole('article', { name: 'Messages with Ada' }, WAIT);
  };

  it('keeps Start a session beside the session of a direct message', async () => {
    linkSessions({ externalId: 'D0:0', count: 1 });
    await openTalk();

    await screen.findByRole('button', { name: 'Open the session Work 1' }, WAIT);
    await openAside();
    fireEvent.click(await screen.findByRole('button', { name: 'Start a session' }, WAIT));

    const goal = await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
    expect(goal).toHaveProperty('value', 'Slack messages\n\nAda: lunch?');
    expect(screen.queryByRole('combobox', { name: 'Link to a session' })).toBeNull();
  });

  it('closes the form once a direct message started its session, so no press starts it twice', async () => {
    await openTalk();
    await openAside();
    fireEvent.click(await screen.findByRole('button', { name: 'Start a session' }, WAIT));
    const sheet = await screen.findByRole('region', { name: 'Start a session' }, WAIT);

    fireEvent.click(within(sheet).getByRole('button', { name: /^Start a session/ }));

    await screen.findByRole('button', { name: /^Open the session/ }, WAIT);
    await waitFor(
      () => expect(screen.queryByRole('region', { name: 'Start a session' })).toBeNull(),
      WAIT,
    );
    const { sessions, sessionExternalTasks } = useAppStore.getState();
    expect(sessions.map(({ goal }) => goal)).toEqual(['Slack messages']);
    expect(
      sessions.flatMap(({ id }) => sessionExternalTasks[id] ?? []).map((task) => task.externalId),
    ).toEqual(['D0:0']);
    const outside = await Promise.all(
      sessions.map(({ id }) => loadOutsideGoal({ get: useAppStore.getState, sessionId: id })),
    );
    const sources = outside.flatMap((goal) => goal?.texts ?? []).map(({ source }) => source);
    expect(new Set(sources)).toEqual(new Set(['the linked task']));
    screen.getByRole('button', { name: 'Start a session' });
  });

  it('shows the three newest of many sessions of a direct message', async () => {
    linkSessions({ externalId: 'D0:0', count: 12 });
    await openTalk();

    fireEvent.click(await screen.findByRole('combobox', { name: 'Open one of 3 sessions' }, WAIT));
    const linked = await screen.findAllByRole('option', undefined, WAIT);
    expect(linked.map((item) => item.textContent)).toEqual(['Work 12', 'Work 11', 'Work 10']);
    await openAside();
    await screen.findByRole('button', { name: 'Start a session' }, WAIT);
  });

  it('starts one session from a thread, then only opens it', async () => {
    linkSessions({ externalId: `C1:${mention.ts}`, count: 1 });
    draw({ channels: [threads()] });
    await openRow(/^Open Ada in #payments-api.*refund/);

    await screen.findByRole('button', { name: 'Open the session Work 1' }, WAIT);
    await openAside();
    await screen.findByRole('button', { name: 'Create a task' }, WAIT);
    expect(screen.queryByRole('button', { name: 'Start a session' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Link to a session' })).toBeNull();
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
