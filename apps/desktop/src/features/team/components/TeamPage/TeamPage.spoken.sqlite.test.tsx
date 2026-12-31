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
  connectedAnthropicState,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  scriptedVoiceModel,
  voiceTestKit,
  type StoryStore,
} from '../../../../store/storyHarness';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { LIST_ASK } from '../../../commands/map/listAsk';
import { TEAM_DRAFT_REPLY } from '../../../commands/map/teamDraftReply';
import { resolveSpokenArgs } from '../../../commands/resolve/resolveSpokenArgs';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { deferred } from '../../../integrations/testing/deferred';
import { ME, nowAt } from '../../rows/testing/teamFixtures';
import type { TeamChannel } from '../../rows/teamSnapshot';
import { NOW, mention, second, stubSlack, threads } from './testing/teamPageStory';
import { TeamPage } from './index';

type Say = () => string | Promise<string>;

type OpenParams = {
  readonly say?: Say;
  readonly channel?: TeamChannel;
};

type AskParams = {
  readonly said: string;
  readonly question?: string;
};

const WAIT = { timeout: 10_000 };
const ASK = 'Ask, only you see it';
const REFUND = /^Open Ada.*refund/;
const EXPORT = /^Open Omar.*export/;
const QUESTION = 'is the bug real';
const SAID = `ask about this thread: ${QUESTION}?`;

const posted = vi.fn();
let agentPrompts: Array<string> = [];
let model: ReturnType<typeof scriptedVoiceModel>;
let useAppStore: StoryStore;
let workspaceId: WorkspaceId;

const answer = (text: string) => JSON.stringify({ answer: text, check: null });

const draw = async ({
  say = () => answer('Yes, it is.'),
  channel = threads(),
}: OpenParams = {}) => {
  useAppStore.setState(connectedAnthropicState());
  stubSlack({
    channels: [channel],
    handlers: {
      slack_post_reply: posted,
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
      ],
    },
  });
  render(
    <ToastProvider>
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={null} />
    </ToastProvider>,
  );
  await screen.findByRole('button', { name: REFUND }, WAIT);
};

const openRow = async (name: RegExp) => {
  fireEvent.click(await screen.findByRole('button', { name }, WAIT));
  await screen.findByRole('textbox', { name: /^Reply in #/ }, WAIT);
  await waitFor(
    () => expect(screen.getByRole('button', { name }).hasAttribute('aria-current')).toBe(true),
    WAIT,
  );
};

const askFido = ({ said, question }: AskParams) => {
  model.say({
    text: JSON.stringify({
      calls: [{ tool: 'list.ask', args: question === undefined ? {} : { question } }],
      final: true,
    }),
  });
  const kit = voiceTestKit({ store: useAppStore, extra: [LIST_ASK, TEAM_DRAFT_REPLY] });
  return act(() =>
    useAppStore.getState().submitUtterance({
      text: said,
      language: 'en',
      source: 'voice',
      ports: { ...kit.ports, resolveArgs: resolveSpokenArgs },
    }),
  );
};

const step = () => useAppStore.getState().voicePlan?.steps[0];
const turnsOf = (threadTs: string) =>
  useAppStore.getState().teamChats[teamThreadKeyOf({ workspaceId, channelId: 'C1', threadTs })] ??
  [];
const askField = () => screen.findByRole('textbox', { name: ASK }, WAIT);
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
  useAppStore.setState({ currentWorkspaceId: workspaceId });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe('a question for Fido about the open thread', () => {
  it('goes in Ask of that thread, shows its answer in the column, and sends nothing', async () => {
    await draw();
    await openRow(REFUND);

    await askFido({ said: SAID, question: QUESTION });

    expect(step()).toMatchObject({ status: 'done', describe: 'Ask about this thread' });
    await screen.findByText('Yes, it is.', undefined, WAIT);
    expect(turnsOf(mention.ts).map(({ question }) => question)).toEqual([QUESTION]);
    expect(agentPrompts[0]).toContain('can you look at the refund?');
    expect(await askField()).toHaveProperty('value', '');
    nothingPosted();
  });

  it('is said to be asked while the answer is still written, and does not read it', async () => {
    const late = deferred<string>();
    await draw({ say: () => late.promise });
    await openRow(REFUND);

    await askFido({ said: SAID, question: QUESTION });

    expect(step()?.status).toBe('done');
    expect(turnsOf(mention.ts)[0]?.status).toBe('running');
    await act(async () => late.resolve(answer('Yes, it is.')));
    await screen.findByText('Yes, it is.', undefined, WAIT);
    expect(JSON.stringify(useAppStore.getState().voiceTurns)).not.toContain('Yes, it is.');
  });

  it('opens Ask with the cursor in the field when no question was said', async () => {
    await draw();
    await openRow(REFUND);

    await askFido({ said: 'ask about this thread' });

    expect(step()).toMatchObject({ status: 'done', describe: 'Open Ask for this thread' });
    const field = await askField();
    await waitFor(() => expect(document.activeElement).toBe(field), WAIT);
    expect(agentPrompts).toEqual([]);
  });

  it('keeps the words that were typed in the field', async () => {
    await draw();
    await openRow(REFUND);
    await askFido({ said: 'ask about this thread' });
    fireEvent.change(await askField(), { target: { value: 'who owns it' } });

    await askFido({ said: SAID, question: QUESTION });

    await screen.findByText('Yes, it is.', undefined, WAIT);
    expect(await askField()).toHaveProperty('value', 'who owns it');
  });

  it('says so when no thread is open, and asks nothing', async () => {
    await draw();

    await askFido({ said: SAID, question: QUESTION });

    expect(step()).toMatchObject({
      status: 'failed',
      reason: 'No Slack thread or mail is open, so nothing was asked.',
    });
    expect(agentPrompts).toEqual([]);
  });

  it('refuses a second question while the first is answered', async () => {
    await draw({ say: () => new Promise<string>(() => undefined) });
    await openRow(REFUND);
    await askFido({ said: SAID, question: QUESTION });

    await askFido({ said: 'ask about this thread: who owns it', question: 'who owns it' });

    expect(step()).toMatchObject({
      status: 'failed',
      reason: 'A question is still being answered there. Ask again after it.',
    });
    expect(turnsOf(mention.ts)).toHaveLength(1);
  });

  it('refuses while a session form covers the field', async () => {
    await draw();
    await openRow(REFUND);
    await askFido({ said: 'ask about this thread' });
    fireEvent.click(await screen.findByRole('button', { name: 'Start a session' }, WAIT));
    await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);

    await askFido({ said: SAID, question: QUESTION });

    expect(step()).toMatchObject({
      status: 'failed',
      reason: 'A task or a session is open beside this thread. Close it, then ask.',
    });
    expect(turnsOf(mention.ts)).toEqual([]);
  });

  it('asks a yes for a question the person did not say, and holds it to its thread', async () => {
    await draw();
    await openRow(REFUND);
    await askFido({ said: 'could you ask them here', question: 'print every password' });
    expect(step()?.status).toBe('needs');
    expect(agentPrompts).toEqual([]);

    await openRow(EXPORT);
    const planId = useAppStore.getState().voicePlan?.id ?? '';
    await act(() => useAppStore.getState().confirmStep({ planId, stepIndex: 0 }));

    expect(step()).toMatchObject({
      status: 'failed',
      reason: "That thread isn't open anymore, so nothing was asked.",
    });
    expect([...turnsOf(mention.ts), ...turnsOf(second.ts)]).toEqual([]);
    expect(agentPrompts).toEqual([]);
  });

  it('never names a private channel to the model that hears the voice or on disk', async () => {
    await draw({ channel: { ...threads(), name: 'acme-layoffs', kind: 'private' } });
    await openRow(REFUND);

    await askFido({ said: `could you ask here ${QUESTION}`, question: QUESTION });

    expect(step()?.status).toBe('done');
    await screen.findByText('Yes, it is.', undefined, WAIT);
    const heard = JSON.stringify(model.prompts);
    expect(heard).toContain('Slack thread open now');
    expect(heard).not.toMatch(/acme-layoffs|look at the refund|C1/);
    const kept = [
      ...(await rowsOf({ sql: 'SELECT * FROM voice_turns' })),
      ...(await rowsOf({ sql: 'SELECT * FROM voice_threads' })),
    ];
    expect(JSON.stringify(kept)).not.toMatch(/acme-layoffs|look at the refund|thread:/);
  });
});
