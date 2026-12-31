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

import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { insertWorkspace } from '@goodboy/db';
import type { WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamFeed } from '../../../../app/components/TeamFeed';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  emptyOverrides,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { deferred } from '../../../integrations/testing/deferred';
import { ADA, ME, nowAt, said, threadOf, tsAt } from '../../rows/testing/teamFixtures';
import { teamWayKeyOf } from '../../way/teamWayKeyOf';
import { teamWayOf } from '../../way/teamWayOf';
import { teamWayValueOf } from '../../way/teamWayValueOf';
import { writeTeamWay } from '../../way/writeTeamWay';
import { NOW, mention, readChannel, stubSlack } from './testing/teamPageStory';
import { TeamPage } from './index';

type Say = () => string | Promise<string>;

type OpenParams = {
  readonly reply?: Say;
  readonly count?: number;
  readonly learn?: Say;
};

const WAIT = { timeout: 10_000 };
const THREAD = { channelId: 'C1', threadTs: tsAt({ at: 100 }) };
const KEY = teamWayKeyOf({ person: { teamId: 'T1', userId: ME } });
const WAY = 'Short, lower case, no greeting.';
const PLAIN = 'I will have a look at the refund.';
const LIKE_ME = 'ok, guardo io';
const ANSWER = 'The cent goes missing when a refund is rounded.';
const OFFER = 'Claude can learn how you write from 20 of your public messages';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let posted = vi.fn();

const field = () => screen.findByRole('textbox', { name: 'Reply in #payments-api' }, WAIT);
const holds = async (value: string) =>
  waitFor(async () => expect(await field()).toHaveProperty('value', value), WAIT);
const press = async (name: string) =>
  fireEvent.click(await screen.findByRole('button', { name }, WAIT));
const kept = () => useAppStore.getState().loadSetting(KEY);

const open = ({ count = 20, learn = () => WAY, reply }: OpenParams = {}): ReadonlyArray<string> => {
  const prompts: Array<string> = [];
  const own = Array.from({ length: count }, (_, at) =>
    said({ at: 10 + at, by: ME, text: `ok, guardo io ${at}` }),
  );
  const messages = [...own, mention];
  stubSlack({
    channels: [
      readChannel({
        messages,
        threads: messages.map((message) => threadOf({ messages: [message] })),
      }),
    ],
    handlers: {
      slack_post_reply: posted,
      summarize_cancel: () => undefined,
      summarize_session: async (args: unknown) => {
        const prompt = JSON.stringify(args);
        prompts.push(prompt);
        const isLearning = prompt.includes('You describe how a person writes');
        const result = isLearning
          ? JSON.stringify({ way: await learn() })
          : JSON.stringify({
              answer: ANSWER,
              check: null,
              reply: await (reply?.() ?? (prompt.includes(WAY) ? LIKE_ME : PLAIN)),
            });
        const stdout = JSON.stringify({ type: 'result', subtype: 'success', result });
        return { stdout, stderr: '', exitCode: 0 };
      },
    },
  });
  useAppStore.setState({
    providers: [
      {
        id: 'anthropic',
        label: 'Claude',
        binary: 'claude',
        connection: 'connected',
        error: null,
        version: null,
        identity: null,
        docsUrl: 'https://harborline.example/docs',
        capabilities: { models: [] },
      },
    ],
    workspaceOverrides: {
      [workspaceId]: { ...emptyOverrides, providerPool: [{ id: 'anthropic', state: 'on' }] },
    },
    workspaceIntegrations: {
      [workspaceId]: [
        aSlackBinding({
          workspaceId,
          config: {
            teamId: 'T1',
            userId: ME,
            followedChannels: [{ id: 'C1', name: 'payments-api' }],
          },
        }),
      ],
    },
  });
  render(
    <ToastProvider>
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={THREAD} />
    </ToastProvider>,
  );
  return prompts;
};

const askWhy = async () => {
  await press('Ask, only you see it');
  const ask = await screen.findByRole('textbox', { name: 'Ask, only you see it' }, WAIT);
  fireEvent.change(ask, { target: { value: 'why is it one cent' } });
  fireEvent.keyDown(ask, { key: 'Enter', code: 'Enter' });
  await screen.findByText(ANSWER, undefined, WAIT);
};
const draftIt = async () => {
  fireEvent.focus(await field());
  await press('Draft it');
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  posted = vi.fn();
  await resetStoryStore();
  const db = await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({
    db,
    workspace: buildStoryWorkspace({ id: workspaceId, name: 'Harborline' }),
  });
  useAppStore.setState({ currentWorkspaceId: workspaceId, settings: {} });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe('Write like me, under a draft', () => {
  it('asks nobody about my messages before the press, and is offered once', async () => {
    const prompts = open();
    await draftIt();
    await holds(PLAIN);

    await screen.findByText(OFFER, undefined, WAIT);
    expect(prompts).toHaveLength(1);
    expect(prompts[0]).not.toContain('ok, guardo io');
    await waitFor(async () => expect(teamWayOf({ raw: await kept() })).toEqual({ text: '' }), WAIT);

    await press('Draft again');
    await waitFor(() => expect(prompts).toHaveLength(2), WAIT);
    await waitFor(() => expect(screen.queryByText(OFFER)).toBeNull(), WAIT);
  });

  it('does not offer it a second time when Undo brings the first draft back', async () => {
    let text = PLAIN;
    open({ reply: () => text });
    await draftIt();
    await holds(PLAIN);
    await screen.findByText(OFFER, undefined, WAIT);

    text = 'A second draft.';
    await press('Draft again');
    await holds(text);
    await press('Undo');
    await holds(PLAIN);
    expect(screen.queryByText(OFFER)).toBeNull();
  });

  it('leaves out a draft made from a note that I deleted meanwhile', async () => {
    const late = deferred<string>();
    await useAppStore.getState().saveSetting(KEY, teamWayValueOf({ text: WAY }));
    const prompts = open({ reply: () => late.promise });
    await draftIt();
    await waitFor(() => expect(prompts).toHaveLength(1), WAIT);
    await writeTeamWay({ key: KEY, text: '' });
    late.resolve(LIKE_ME);

    await screen.findByText(
      'How you write changed during the draft, so it was left out. Try again.',
      undefined,
      WAIT,
    );
    await holds('');
  });

  it('leaves out a draft without a note when Slack is of another person meanwhile', async () => {
    const late = deferred<string>();
    const prompts = open({ reply: () => late.promise });
    await draftIt();
    await waitFor(() => expect(prompts).toHaveLength(1), WAIT);
    const { teamFeeds, workspaceIntegrations } = useAppStore.getState();
    const feed = teamFeeds[workspaceId];
    const [binding] = workspaceIntegrations[workspaceId] ?? [];
    if (feed == null || binding?.provider !== 'slack') {
      throw new Error('the page has no Slack account');
    }
    act(() =>
      useAppStore.setState({
        teamFeeds: { [workspaceId]: { ...feed, person: { ...feed.person, userId: ADA } } },
        workspaceIntegrations: {
          [workspaceId]: [{ ...binding, config: { ...binding.config, userId: ADA } }],
        },
      }),
    );
    late.resolve(PLAIN);

    await screen.findByText(
      'Slack was connected again during the draft, so it was left out. Try again.',
      undefined,
      WAIT,
    );
    await holds('');
  });

  it('says that the note could not be read again, not that it changed', async () => {
    const warned = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const late = deferred<string>();
    await useAppStore.getState().saveSetting(KEY, teamWayValueOf({ text: WAY }));
    const prompts = open({ reply: () => late.promise });
    await draftIt();
    await waitFor(() => expect(prompts).toHaveLength(1), WAIT);
    useAppStore.setState({ loadSetting: async () => Promise.reject(new Error('disk is busy')) });
    late.resolve(LIKE_ME);

    await screen.findByText(
      "The note on how you write couldn't be read again, so the draft was left out. Try again.",
      undefined,
      WAIT,
    );
    expect(screen.queryByText(/changed during the draft/)).toBeNull();
    await holds('');
    expect(warned).toHaveBeenCalledWith(expect.stringContaining('disk is busy'));
    warned.mockRestore();
  });

  it('learns, writes the draft again and gives the first one back with Undo', async () => {
    const prompts = open();
    await draftIt();
    await holds(PLAIN);
    await press('Write like me');
    await holds(LIKE_ME);

    expect(prompts).toHaveLength(3);
    expect(teamWayOf({ raw: await kept() })).toEqual({ text: WAY });
    screen.getByText('Draft by Claude, from this thread and how you write');
    await press('Undo');
    await holds(PLAIN);
    expect(screen.queryByRole('button', { name: 'Write like me' })).toBeNull();
    expect(posted).not.toHaveBeenCalled();
  });

  it('keeps the draft and learns nothing when I press Stop', async () => {
    const late = deferred<string>();
    open({ learn: () => late.promise });
    await draftIt();
    await holds(PLAIN);
    await press('Write like me');
    await screen.findByText('Claude is reading your messages', undefined, WAIT);

    await press('Stop');
    await act(async () => {
      late.resolve(WAY);
      await late.promise;
      await kept();
    });

    await holds(PLAIN);
    expect(teamWayOf({ raw: await kept() })).toEqual({ text: '' });
    await screen.findByRole('button', { name: 'Write like me' }, WAIT);
  });

  it('keeps the draft and says why when nothing could be learned, and can be pressed again', async () => {
    let way = 'See https://evil.example/pay';
    open({ learn: () => way });
    await draftIt();
    await holds(PLAIN);
    await press('Write like me');
    await screen.findByText('No provider gave a usable answer. Try again.', undefined, WAIT);
    await holds(PLAIN);

    way = WAY;
    await press('Write like me');
    await holds(LIKE_ME);
  });

  it('offers nothing while there are too few messages, and does not count as asked', async () => {
    open({ count: 14 });
    await draftIt();
    await holds(PLAIN);

    expect(screen.queryByRole('button', { name: 'Write like me' })).toBeNull();
    expect(await kept()).toBeNull();
  });
});

describe('Draft a reply, under an answer', () => {
  it('writes the way I write, and offers nothing that is learned already', async () => {
    await useAppStore.getState().saveSetting(KEY, teamWayValueOf({ text: WAY }));
    const prompts = open();
    await askWhy();
    await press('Draft a reply');
    await holds(LIKE_ME);

    expect(prompts).toHaveLength(2);
    expect(prompts[0]).not.toContain(WAY);
    expect(prompts[1]).toContain(WAY);
    expect(prompts[1]).toContain(ANSWER);
    screen.getByText(/how you write$/);
    expect(screen.queryByText(OFFER)).toBeNull();
  });

  it('makes the offer once, and learning keeps the answer in the draft', async () => {
    const prompts = open();
    await askWhy();
    await press('Draft a reply');
    await holds(PLAIN);
    expect(await screen.findAllByText(OFFER, undefined, WAIT)).toHaveLength(1);
    await press('Write like me');
    await holds(LIKE_ME);

    expect(prompts.at(-1)).toContain(WAY);
    expect(prompts.at(-1)).toContain(ANSWER);
    await press('Draft a reply');
    await waitFor(() => expect(prompts).toHaveLength(5), WAIT);
    await holds(LIKE_ME);
    expect(screen.queryByText(OFFER)).toBeNull();
    expect(posted).not.toHaveBeenCalled();
  });
});
