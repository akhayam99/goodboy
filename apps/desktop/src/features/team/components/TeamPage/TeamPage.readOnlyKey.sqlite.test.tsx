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
import {
  insertWorkspace,
  upsertIntegrationBinding,
  upsertIntegrationCredential,
} from '@goodboy/db';
import type { SlackIntegrationBinding, WorkspaceId } from '@goodboy/types';
import { nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { TeamFeed } from '../../../../app/components/TeamFeed';
import { ToastProvider } from '../../../../shared/components/Toast';
import {
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
  buildStoryWorkspace,
  connectedAnthropicState,
  emptyOverrides,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
} from '../../../../store/storyHarness';
import { SLACK_CHOICES } from '../../../integrations/slack/connect/slackChoices';
import { slackScopesOf } from '../../../integrations/slack/connect/slackScopesOf';
import { deferred } from '../../../integrations/testing/deferred';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { ADA, ME, nowAt, reachOf, said, threadOf, tsAt } from '../../rows/testing/teamFixtures';
import type { TeamReach } from '../../rows/teamSnapshot';
import {
  NOW,
  PERSON,
  mention,
  readChannel,
  stubSlack,
  type Handlers,
} from './testing/teamPageStory';
import { TeamPage } from './index';

type Write = Pick<TeamReach['rights'], 'canReply' | 'canReact'>;

const WAIT = { timeout: 10_000 };
const READ_ONLY: Write = { canReply: false, canReact: false };
const FULL: Write = { canReply: true, canReact: true };
const UNKNOWN: Write = { canReply: null, canReact: null };
const NO_RIGHT = {
  kind: 'scope',
  message: 'the key has no such right: missing_scope: chat:write',
  failureKind: 'denied',
};
const EVERY_SCOPE = slackScopesOf({ chosen: new Set(SLACK_CHOICES.map(({ id }) => id)) });
const LINE = 'This key can only read Slack';

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
let write: Write;
let keyTurn: number;
const posted = vi.fn();

const liked = () => {
  const message = { ...mention, reactions: [{ name: 'eyes', count: 1, users: [ADA] }] };
  return readChannel({ messages: [message], threads: [threadOf({ messages: [message] })] });
};

const bindingNow = (): SlackIntegrationBinding | undefined =>
  useAppStore
    .getState()
    .workspaceIntegrations[workspaceId]?.find(
      (binding): binding is SlackIntegrationBinding => binding.provider === 'slack',
    );

const draw = async (rights: Write, handlers: Handlers = {}) => {
  write = rights;
  keyTurn = 1;
  const channel = liked();
  const binding = aSlackBinding({
    workspaceId,
    config: {
      ...PERSON,
      userName: 'robin',
      followedChannels: [{ id: 'C1', name: 'payments-api' }],
      hasSelectedChannels: true,
      isToldWhenNamed: true,
    },
  });
  await upsertIntegrationCredential(storySqlite(), {
    id: binding.credentialId,
    provider: 'slack',
    label: 'robin',
    account: 'Harborline',
    createdAt: binding.createdAt,
    updatedAt: binding.updatedAt,
  });
  await upsertIntegrationBinding({ db: storySqlite(), binding });
  stubSlack({
    channels: [channel],
    handlers: {
      slack_snapshot: () => ({
        ...PERSON,
        ...reachOf(),
        rights: { ...reachOf().rights, ...write },
        keyTurn,
        channels: [channel],
        threadFailures: [],
      }),
      slack_post_reply: posted,
      slack_connect: () => null,
      integration_binding_replace_secret: () => null,
      slack_token_proof: () => {
        write = FULL;
        return {
          connection: { ...PERSON, teamName: 'Harborline', userName: 'robin' },
          scopes: EVERY_SCOPE,
        };
      },
      ...handlers,
    },
  });
  useAppStore.setState({ workspaceIntegrations: { [workspaceId]: [binding] } });
  render(
    <ToastProvider>
      <TeamFeed />
      <TeamPage workspaceId={workspaceId} asked={null} />
    </ToastProvider>,
  );
  fireEvent.click(await screen.findByRole('button', { name: /^Open Ada in #payments-api/ }, WAIT));
  await screen.findByRole('article', { name: 'Thread in #payments-api' }, WAIT);
};

const place = () => ({ workspaceId, channelId: 'C1', threadTs: tsAt({ at: 100 }) });
const dock = () => within(screen.getByRole('region', { name: 'Reply' }));
const button = (name: string) => screen.getByRole('button', { name });
const field = () => screen.getByRole('textbox', { name: 'Reply in #payments-api' });
const type = (value: string) => fireEvent.change(field(), { target: { value } });
const connectSteps = () => dock().findByRole('region', { name: 'Connect Slack' }, WAIT);
const connectAgain = async () =>
  fireEvent.paste(await connectSteps(), {
    clipboardData: { getData: () => 'xoxp-1-stand-in-key-of-robin' },
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.useFakeTimers({ toFake: ['Date'], now: nowAt({ at: NOW }) });
  posted.mockReset();
  posted.mockReturnValue({
    ...said({ at: 7_100, by: ME, text: 'on it', thread: 100 }),
    botId: null,
  });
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

describe('a key that can only read', () => {
  it('says so before a word is typed, and keeps the rest of the thread', async () => {
    await draw(READ_ONLY);

    dock().getByText(LINE);
    button('Let it reply');
    expect(screen.queryByRole('button', { name: 'Reply' })).toBeNull();
    expect(screen.queryByRole('textbox', { name: 'Reply in #payments-api' })).toBeNull();
    fireEvent.click(button('Ask, only you see it'));
    await screen.findByRole('button', { name: 'Create a task' }, WAIT);
    button('Start a session');
    dock().getByText(LINE);
  });

  it('shows the reactions of others and none to press', async () => {
    await draw(READ_ONLY);

    screen.getByRole('img', { name: /^:eyes: 1/ });
    expect(screen.queryByRole('button', { name: /^:eyes:/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Add a reaction' })).toBeNull();
  });

  it('opens the steps with the key R too', async () => {
    await draw(READ_ONLY);
    fireEvent.keyDown(document.body, { key: 'r', code: 'KeyR' });

    await connectSteps();
  });

  it('goes from one button to a field that can send, and sends nothing alone', async () => {
    await draw(READ_ONLY);
    fireEvent.click(button('Let it reply'));
    await connectAgain();

    await screen.findByRole('button', { name: 'Send to #payments-api' }, WAIT);
    await waitFor(() => expect(document.activeElement).toBe(field()), WAIT);
    expect(screen.queryByText(LINE)).toBeNull();
    expect(screen.queryByRole('region', { name: 'Connect Slack' })).toBeNull();
    button('Add a reaction');
    expect(posted).not.toHaveBeenCalled();
    expect(bindingNow()?.config).toMatchObject({
      followedChannels: [{ id: 'C1', name: 'payments-api' }],
      isToldWhenNamed: true,
    });
  });

  it('leaves the focus in Ask when the key is mended while I type there', async () => {
    useAppStore.setState(connectedAnthropicState());
    await draw(READ_ONLY);
    fireEvent.click(button('Ask, only you see it'));
    const ask = await screen.findByRole('textbox', { name: 'Ask, only you see it' }, WAIT);
    fireEvent.click(button('Let it reply'));
    const steps = await connectSteps();
    act(() => ask.focus());
    fireEvent.change(ask, { target: { value: 'is this' } });
    fireEvent.paste(steps, { clipboardData: { getData: () => 'xoxp-1-stand-in-key-of-robin' } });
    await waitFor(
      () => expect(screen.queryByRole('region', { name: 'Connect Slack' })).toBeNull(),
      WAIT,
    );
    await screen.findByRole('textbox', { name: 'Reply in #payments-api' }, WAIT);
    expect(document.activeElement).toBe(ask);
  });

  it('shows the steps or a form of the column, never both', async () => {
    await draw(READ_ONLY);
    fireEvent.click(button('Ask, only you see it'));
    fireEvent.click(await screen.findByRole('button', { name: 'Start a session' }, WAIT));
    const goal = await screen.findByRole('textbox', { name: 'Session goal' }, WAIT);
    fireEvent.click(button('Let it reply'));
    await connectSteps();
    await screen.findByRole('button', { name: 'Ask, only you see it' }, WAIT);

    fireEvent.keyDown(document.body, { key: 'a', code: 'KeyA' });
    await waitFor(
      () => expect(screen.queryByRole('button', { name: 'Ask, only you see it' })).toBeNull(),
      WAIT,
    );
    await waitFor(
      () => expect(screen.queryByRole('region', { name: 'Connect Slack' })).toBeNull(),
      WAIT,
    );
    await waitFor(() => expect(document.activeElement).toBe(goal), WAIT);
  });

  it('goes back to the thread when the steps are closed', async () => {
    await draw(READ_ONLY);
    fireEvent.click(button('Let it reply'));
    await connectSteps();
    fireEvent.click(button('Close Slack'));

    dock().getByText(LINE);
    button('Let it reply');
  });

  it('keeps words that are already there, with the button in the place of Send', async () => {
    await draw(READ_ONLY);
    useAppStore
      .getState()
      .writeTeamReply({ workspaceId, channelId: 'C1', threadTs: tsAt({ at: 100 }), text: 'on it' });
    fireEvent.click(button('Let it reply'));
    await connectSteps();
    fireEvent.click(button('Close Slack'));
    fireEvent.click(button('Let it reply'));
    await connectAgain();

    await screen.findByRole('button', { name: 'Send to #payments-api' }, WAIT);
    expect(field()).toHaveProperty('value', 'on it');
    expect(posted).not.toHaveBeenCalled();
  });

  it('draws the field for words that wait, with the line and the button for Send', async () => {
    useAppStore
      .getState()
      .writeTeamReply({ workspaceId, channelId: 'C1', threadTs: tsAt({ at: 100 }), text: 'on it' });
    await draw(READ_ONLY);

    await waitFor(() => expect(field()).toHaveProperty('value', 'on it'), WAIT);
    await dock().findByText(LINE, undefined, WAIT);
    expect(screen.queryByRole('button', { name: /^Send/ })).toBeNull();
    const submit = { key: 'Enter', code: 'Enter' };
    fireEvent.keyDown(field(), { ...submit, metaKey: true });
    if (screen.queryByRole('textbox', { name: 'Reply in #payments-api' }) !== null) {
      fireEvent.keyDown(field(), { ...submit, ctrlKey: true });
    }
    await connectSteps();
    expect(posted).not.toHaveBeenCalled();
  });

  it('stops at a new key that cannot reply either', async () => {
    await draw(READ_ONLY, {
      slack_token_proof: () => ({
        connection: { ...PERSON, teamName: 'Harborline', userName: 'robin' },
        scopes: ['channels:read', 'channels:history', 'users:read'],
      }),
    });
    fireEvent.click(button('Let it reply'));
    await connectAgain();

    await screen.findByText("This key can read, but it can't reply", undefined, WAIT);
    button('Keep it for reading');
  });

  it('drops the words when the key is of another person', async () => {
    await draw(READ_ONLY, {
      slack_token_proof: () => ({
        connection: { ...PERSON, userId: ADA, teamName: 'Harborline', userName: 'ada' },
        scopes: EVERY_SCOPE,
      }),
    });
    useAppStore.getState().writeTeamReply({ ...place(), text: 'on it' });
    fireEvent.click(button('Let it reply'));
    await connectAgain();
    fireEvent.click(await screen.findByRole('button', { name: 'Use ada' }, WAIT));

    await waitFor(() => expect(bindingNow()?.config.userId).toBe(ADA), WAIT);
    await waitFor(() => expect(useAppStore.getState().teamReplies).toEqual({}), WAIT);
    expect(posted).not.toHaveBeenCalled();
  });

  it('keeps the draft Fido is writing while the steps are open', async () => {
    const late = deferred<string>();
    const cancelled = vi.fn();
    useAppStore.getState().askTeamDraft({ ...place(), goal: 'Friday works' });
    useAppStore.setState({
      providers: [
        {
          id: 'anthropic',
          label: 'anthropic',
          binary: 'anthropic',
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
    });
    const asked = vi.fn();
    await draw(READ_ONLY, {
      summarize_cancel: cancelled,
      summarize_session: async () => {
        asked();
        const result = await late.promise;
        const stdout = JSON.stringify({ type: 'result', subtype: 'success', result });
        return { stdout, stderr: '', exitCode: 0 };
      },
    });
    await waitFor(() => expect(asked).toHaveBeenCalledTimes(1), WAIT);
    fireEvent.click(button('Let it reply'));
    await connectSteps();
    late.resolve(JSON.stringify({ reply: 'Friday works for me.' }));

    await waitFor(() => expect(field()).toHaveProperty('value', 'Friday works for me.'), WAIT);
    expect(cancelled).not.toHaveBeenCalled();
    await connectAgain();
    await screen.findByRole('button', { name: 'Send to #payments-api' }, WAIT);
    expect(field()).toHaveProperty('value', 'Friday works for me.');
    await waitFor(() => expect(document.activeElement).toBe(field()), WAIT);
    expect(posted).not.toHaveBeenCalled();
  });

  it('stays quiet about a right it does not know', async () => {
    await draw(UNKNOWN);

    field();
    button('Add a reaction');
    expect(screen.queryByText(LINE)).toBeNull();
    expect(screen.queryByRole('button', { name: 'Let it reply' })).toBeNull();
  });
});

describe('a no that a press gets back', () => {
  const send = async (rights: Write, answer: unknown) => {
    await draw(rights);
    posted.mockImplementationOnce(() => {
      throw answer;
    });
    type('on it');
    fireEvent.click(button('Send to #payments-api'));
  };

  it('offers the one button for a missing right, then sends the same words', async () => {
    await send(UNKNOWN, NO_RIGHT);

    await screen.findByText("This key can't send messages", undefined, WAIT);
    expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();
    fireEvent.click(button('Let it reply'));
    await connectAgain();

    const again = await screen.findByRole('button', { name: 'Send to #payments-api' }, WAIT);
    expect(field()).toHaveProperty('value', 'on it');
    await waitFor(() => expect(document.activeElement).toBe(field()), WAIT);
    expect(screen.queryByText("This key can't send messages")).toBeNull();
    expect(posted).toHaveBeenCalledTimes(1);

    fireEvent.click(again);
    await waitFor(() => expect(posted).toHaveBeenCalledTimes(2), WAIT);
    expect(posted.mock.lastCall?.[0]).toMatchObject({ text: 'on it' });
  });

  it('asks to connect again for a dead key', async () => {
    await send(FULL, { kind: 'auth', message: 'authentication failed: token_revoked' });

    await screen.findByText("Slack doesn't accept this key anymore", undefined, WAIT);
    fireEvent.click(button('Connect again'));
    await connectSteps();
  });

  it('never calls a locked keychain a no of Slack', async () => {
    await send(FULL, { kind: 'secret', message: 'secret store error: locked' });

    await screen.findByText("Your key couldn't be read on this Mac.", undefined, WAIT);
    button('Send again');
    expect(screen.queryByRole('button', { name: 'Connect again' })).toBeNull();
    expect(screen.queryByText(/Slack doesn't accept/)).toBeNull();
  });

  it('forgets the no when another window gave the key its right', async () => {
    await send(UNKNOWN, NO_RIGHT);
    await screen.findByText("This key can't send messages", undefined, WAIT);

    write = FULL;
    useAppStore.getState().lookAtTeamAgain({ workspaceId });

    await screen.findByRole('button', { name: 'Send to #payments-api' }, WAIT);
    expect(field()).toHaveProperty('value', 'on it');
  });

  it('forgets a dead key when another window put a good one with the same rights', async () => {
    await send(FULL, { kind: 'auth', message: 'authentication failed: token_revoked' });
    await screen.findByText("Slack doesn't accept this key anymore", undefined, WAIT);

    keyTurn = 2;
    useAppStore.getState().lookAtTeamAgain({ workspaceId });

    await screen.findByRole('button', { name: 'Send to #payments-api' }, WAIT);
    expect(field()).toHaveProperty('value', 'on it');
    expect(screen.queryByRole('button', { name: 'Connect again' })).toBeNull();
  });

  it('stops at a new key that cannot react either', async () => {
    await draw(UNKNOWN, {
      slack_add_reaction: () => {
        throw { ...NO_RIGHT, message: 'missing_scope: reactions:write' };
      },
      slack_token_proof: () => ({
        connection: { ...PERSON, teamName: 'Harborline', userName: 'robin' },
        scopes: EVERY_SCOPE.filter((scope) => scope !== 'reactions:write'),
      }),
    });
    fireEvent.click(button(':eyes: 1, Ada'));
    fireEvent.click(await screen.findByRole('button', { name: 'Let it react' }, WAIT));
    await connectAgain();

    await screen.findByText("This key can't add reactions", undefined, WAIT);
    button('Open Slack with reactions:write');
    button('Keep it without reactions');
  });

  it('offers the way beside the thread when a reaction is refused', async () => {
    await draw(UNKNOWN, {
      slack_add_reaction: () => {
        throw { ...NO_RIGHT, message: 'missing_scope: reactions:write' };
      },
    });
    fireEvent.click(button(':eyes: 1, Ada'));

    await dock().findByText("This key can't add reactions", undefined, WAIT);
    expect(useAppStore.getState().notifications).toEqual([]);
    fireEvent.click(button('Let it react'));
    await connectAgain();

    await screen.findByRole('textbox', { name: 'Reply in #payments-api' }, WAIT);
    expect(screen.queryByText("This key can't add reactions")).toBeNull();
  });
});
