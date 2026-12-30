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
import type { ProviderId, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamFeed } from '../../../../app/components/TeamFeed';
import { ToastProvider } from '../../../../shared/components/Toast';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryWorkspace,
  emptyOverrides,
  importStore,
  openStorySqlite,
  resetStoryStore,
  type StoryStore,
} from '../../../../store/storyHarness';
import { deferred } from '../../../integrations/testing/deferred';
import { ME, nowAt, said, tsAt } from '../../rows/testing/teamFixtures';
import { NOW, stubSlack, threads } from './testing/teamPageStory';
import { TeamPage } from './index';

type Say = (prompt: string) => string | Promise<string>;

const WAIT = { timeout: 10_000 };
const THREAD = { channelId: 'C1', threadTs: tsAt({ at: 100 }) };
const GOAL = 'Friday works';
const DRAFT = 'Friday works for me.';
const THREADS_SETTING = 'voice.readsThreads';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let posted = vi.fn();
let order: ReadonlyArray<ProviderId> = ['anthropic'];

const connect = (ids: ReadonlyArray<ProviderId>) =>
  useAppStore.setState({
    providers: ids.map((id) => ({
      id,
      label: id,
      binary: id,
      connection: 'connected' as const,
      error: null,
      version: null,
      identity: null,
      docsUrl: 'https://harborline.example/docs',
      capabilities: { models: [] },
    })),
    workspaceOverrides: {
      [workspaceId]: { ...emptyOverrides, providerPool: ids.map((id) => ({ id, state: 'on' })) },
    },
  });

type RefuseParams = {
  readonly refused: ReadonlyArray<ProviderId>;
  readonly allowed: ReadonlyArray<ProviderId>;
};

const refuse = ({ refused, allowed }: RefuseParams) =>
  useAppStore
    .getState()
    .saveSetting(THREADS_SETTING, JSON.stringify({ isOn: true, allowed, refused }));

const reply = (text: string) => JSON.stringify({ reply: text });
const field = () => screen.findByRole('textbox', { name: 'Reply in #payments-api' }, WAIT);
const place = () => ({ workspaceId, ...THREAD });
const ask = () => useAppStore.getState().askTeamDraft({ ...place(), goal: GOAL });
const holds = async (value: string) =>
  waitFor(async () => expect(await field()).toHaveProperty('value', value), WAIT);

const open = (say: Say): ReadonlyArray<string> => {
  const prompts: Array<string> = [];
  stubSlack({
    channels: [threads()],
    handlers: {
      slack_post_reply: posted,
      summarize_cancel: () => undefined,
      summarize_session: async (args: unknown) => {
        const prompt = JSON.stringify(args);
        prompts.push(prompt);
        const result = await say(prompt);
        const stdout = JSON.stringify({ type: 'result', subtype: 'success', result });
        return { stdout, stderr: '', exitCode: 0 };
      },
    },
  });
  connect(order);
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
  render(
    <ToastProvider>
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={THREAD} />
    </ToastProvider>,
  );
  return prompts;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  posted = vi.fn();
  order = ['anthropic'];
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

describe('a reply asked with the voice, on the page of the thread', () => {
  it('opens the field with one draft that says what was asked, and sends nothing', async () => {
    ask();
    const prompts = open(() => reply(DRAFT));

    await holds(DRAFT);

    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain(GOAL);
    expect(posted).not.toHaveBeenCalled();
    expect(useAppStore.getState().teamAsks).toEqual({});
    expect(screen.queryByRole('button', { name: 'Undo' })).toBeNull();
  });

  it('gives back the words that were in the field with Undo', async () => {
    useAppStore.getState().writeTeamReply({ ...place(), text: 'mine' });
    ask();
    open(() => reply(DRAFT));
    await holds(DRAFT);

    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await holds('mine');
    expect(posted).not.toHaveBeenCalled();
  });

  it('keeps the words with the reason when no draft comes', async () => {
    useAppStore.getState().writeTeamReply({ ...place(), text: 'mine' });
    ask();
    open(() => 'no shape at all');

    await screen.findByText('No provider gave a usable answer. Try again.', undefined, WAIT);
    await holds('mine');
  });

  it('writes the newest ask when a second one comes while the first is written', async () => {
    const late = deferred<string>();
    let round = 0;
    ask();
    const prompts = open(() => {
      round += 1;
      return round === 1 ? late.promise : reply('Monday works for me.');
    });
    await waitFor(() => expect(prompts).toHaveLength(1), WAIT);

    act(() => useAppStore.getState().askTeamDraft({ ...place(), goal: 'Monday works' }));
    await holds('Monday works for me.');
    late.resolve(reply(DRAFT));
    await new Promise((resolve) => setTimeout(resolve, 50));

    await holds('Monday works for me.');
  });

  const askWhileSending = async (): Promise<ReadonlyArray<string>> => {
    useAppStore.getState().writeTeamReply({ ...place(), text: 'on it' });
    const prompts = open(() => reply(DRAFT));
    fireEvent.click(await screen.findByRole('button', { name: 'Send to #payments-api' }, WAIT));
    await waitFor(async () => expect(await field()).toHaveProperty('readOnly', true), WAIT);
    act(ask);
    await act(async () => undefined);
    return prompts;
  };

  it('waits for a reply that is on its way, then reads the thread with it', async () => {
    const sending = deferred<unknown>();
    posted = vi.fn(() => sending.promise);
    const prompts = await askWhileSending();
    expect(prompts).toHaveLength(0);
    expect(useAppStore.getState().teamAsks[workspaceId]?.goal).toBe(GOAL);
    await holds('on it');

    sending.resolve({ ...said({ at: 300, by: ME, text: 'on it' }), botId: null });
    await holds(DRAFT);

    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('on it');
    expect(posted).toHaveBeenCalledTimes(1);
  });

  it('writes the draft over a reply that Slack refused, and Undo gives it back', async () => {
    const sending = deferred<never>();
    posted = vi.fn(() => sending.promise);
    const prompts = await askWhileSending();
    expect(prompts).toHaveLength(0);

    sending.reject({ kind: 'api', message: 'not_in_channel' });
    await holds(DRAFT);
    fireEvent.click(screen.getByRole('button', { name: 'Undo' }));

    await holds('on it');
  });

  it('skips a provider that was refused for Slack, and takes the next one', async () => {
    order = ['copilot', 'anthropic'];
    await refuse({ refused: ['copilot'], allowed: ['anthropic'] });
    ask();
    const prompts = open(() => reply(DRAFT));

    await holds(DRAFT);

    expect(prompts).toHaveLength(1);
    expect(prompts[0]).toContain('"providerId":"anthropic"');
  });

  it('asks no refused provider, and leaves Draft it by hand as it is', async () => {
    await refuse({ refused: ['anthropic'], allowed: [] });
    ask();
    const prompts = open(() => reply(DRAFT));

    await screen.findByText(/^No provider you allow can read your Slack threads now/, {}, WAIT);
    expect(prompts).toHaveLength(0);

    fireEvent.click(screen.getByRole('button', { name: 'Draft it' }));

    await holds(DRAFT);
    expect(prompts).toHaveLength(1);
  });

  it('sends nothing when what was refused cannot be read', async () => {
    const { loadSetting } = useAppStore.getState();
    useAppStore.setState({
      loadSetting: async (key) => {
        if (key === THREADS_SETTING) {
          throw new Error('The database is busy.');
        }
        return loadSetting(key);
      },
    });
    ask();
    const prompts = open(() => reply(DRAFT));

    await screen.findByText('The database is busy.', undefined, WAIT);

    expect(prompts).toHaveLength(0);
    useAppStore.setState({ loadSetting });
  });

  it('forgets an ask that waited for more than a minute', async () => {
    ask();
    vi.setSystemTime(nowAt({ at: NOW }) + 61_000);
    const prompts = open(() => reply(DRAFT));

    await field();
    await waitFor(() => expect(useAppStore.getState().teamAsks).toEqual({}), WAIT);

    expect(prompts).toHaveLength(0);
  });
});
