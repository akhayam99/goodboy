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

import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import {
  insertWorkspace,
  listIntegrationCredentials,
  markTeamThreadsSeen,
  upsertIntegrationBinding,
  upsertIntegrationCredential,
} from '@goodboy/db';
import type { SlackIntegrationBinding, SlackIntegrationConfig, WorkspaceId } from '@goodboy/types';
import { nextProjectId, nextWorkspaceId } from '@goodboy/types/testing';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  STORE_IMPORT_TIMEOUT_MS,
  buildStoryProject,
  buildStoryWorkspace,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../../store/storyHarness';
import type { SlackChannel } from '../../../integrations/slack/client';
import { aSlackBinding } from '../../../integrations/slack/testing/aSlackBinding';
import { SlackConnect } from './index';

const WAIT = { timeout: 5_000 };
const SECRET = 'xoxp-1-stand-in-key-of-robin';
const OLD_SCOPES = [
  'channels:read',
  'channels:history',
  'users:read',
  'chat:write',
  'reactions:write',
];
const ALL_SCOPES = [
  ...OLD_SCOPES,
  'groups:read',
  'groups:history',
  'im:read',
  'im:history',
  'mpim:read',
  'mpim:history',
  'usergroups:read',
];
const REVOKED = { kind: 'auth', message: 'token_revoked', failureKind: 'bad_credentials' };
const NEEDS_ADMIN = { kind: 'api', message: 'team_access_not_granted', failureKind: 'denied' };

let useAppStore: StoryStore;
let workspaceId: WorkspaceId;
const onDone = vi.fn();

type ChannelParams = {
  readonly name: string;
  readonly kind?: SlackChannel['kind'];
};

const channel = ({ name, kind = 'public' }: ChannelParams): SlackChannel => ({
  id: `C-${name}`,
  name,
  isMember: true,
  kind,
  topic: null,
  memberCount: 4,
});

const manyChannels = (count: number): ReadonlyArray<SlackChannel> => [
  ...Array.from({ length: count - 2 }, (_, index) => channel({ name: `team-${index}` })),
  channel({ name: 'payments-api' }),
  channel({ name: 'harborline-launch', kind: 'private' }),
];

type StubParams = {
  readonly scopes?: ReadonlyArray<string>;
  readonly userId?: string;
  readonly channels?: ReadonlyArray<SlackChannel>;
  readonly handlers?: Readonly<Record<string, unknown>>;
};

const stub = ({
  scopes = ALL_SCOPES,
  userId = 'U-ME',
  channels = manyChannels(42),
  handlers = {},
}: StubParams = {}) =>
  stubStoryInvoke({
    slack_token_proof: {
      connection: { teamId: 'T-harborline', teamName: 'Harborline', userId, userName: 'robin' },
      scopes,
    },
    slack_connect: null,
    integration_binding_replace_secret: null,
    slack_list_channels: channels,
    slack_list_users: [],
    open_url: null,
    ...handlers,
  });

const hold = async (config: Partial<SlackIntegrationConfig> = {}) => {
  const binding = aSlackBinding({ workspaceId, config: { userName: 'robin', ...config } });
  const { credentialId, createdAt, updatedAt } = binding;
  await upsertIntegrationCredential(storySqlite(), {
    id: credentialId,
    provider: 'slack',
    label: 'robin',
    account: 'Harborline',
    createdAt,
    updatedAt,
  });
  await upsertIntegrationBinding({ db: storySqlite(), binding });
  useAppStore.setState({ workspaceIntegrations: { [workspaceId]: [binding] } });
};

const show = () =>
  render(
    <SlackConnect
      workspaceId={workspaceId}
      need="read"
      why={null}
      hasHead
      isFlat={false}
      shouldTakeFocus={false}
      onDone={onDone}
      onClose={null}
    />,
  );

const paste = (text: string) =>
  fireEvent.paste(screen.getByRole('region', { name: 'Connect Slack' }), {
    clipboardData: { getData: () => text },
  });

const configNow = () =>
  useAppStore
    .getState()
    .workspaceIntegrations[workspaceId]?.find(
      (binding): binding is SlackIntegrationBinding => binding.provider === 'slack',
    )?.config;

const channelsStep = () => screen.findByText('Which channels do you want to read here?', {}, WAIT);

const openedScopes = (): ReadonlyArray<string> => {
  const call = storySpies.tauriInvoke.mock.calls
    .filter(([command]) => command === 'open_url')
    .at(-1);
  const url = /https:[^"]+/.exec(JSON.stringify(call?.[1] ?? ''))?.[0] ?? '';
  const manifest = JSON.parse(new URL(url).searchParams.get('manifest_json') ?? '{}');
  return manifest.oauth_config.scopes.user;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  onDone.mockReset();
  await resetStoryStore();
  await openStorySqlite();
  workspaceId = nextWorkspaceId();
  await insertWorkspace({
    db: storySqlite(),
    workspace: buildStoryWorkspace({ id: workspaceId, name: 'Harborline' }),
  });
  useAppStore.setState({
    currentWorkspaceId: workspaceId,
    workspaceIntegrations: { [workspaceId]: [] },
    projects: [buildStoryProject({ id: nextProjectId(), workspaceId, name: 'payments-api' })],
  });
});

afterEach(cleanup);

describe('the guide of Slack', () => {
  it('asks Slack for what the switches say', async () => {
    stub();
    show();
    fireEvent.click(screen.getByRole('switch', { name: 'Direct messages' }));
    fireEvent.click(screen.getByRole('button', { name: 'Create it in Slack' }));

    await waitFor(() => expect(openedScopes()).toContain('groups:history'));
    expect(openedScopes()).toContain('usergroups:read');
    expect(openedScopes().some((scope) => /^m?p?im:/.test(scope))).toBe(false);
    screen.getByRole('img', { name: /User OAuth Token/ });

    fireEvent.click(screen.getByRole('button', { name: 'Public channels only' }));
    await waitFor(() => expect(openedScopes()).toEqual(OLD_SCOPES));
  });

  it('names a wrong key before any call, and draws none of it', async () => {
    stub();
    show();
    paste('xoxb-1-stand-in-key-of-robin');

    await screen.findByText('This is the token of a bot');
    expect(storySpies.tauriInvoke.mock.calls.map(([command]) => command)).not.toContain(
      'slack_token_proof',
    );
    expect(document.body.textContent).not.toContain('stand-in');
  });

  it('goes from a new key to the channels, with the ones of my projects ready', async () => {
    stub();
    show();
    paste(SECRET);
    await channelsStep();

    const list = within(await screen.findByRole('list', { name: 'Channels' }));
    const rows = list.getAllByRole('checkbox');
    expect(rows).toHaveLength(42);
    expect(rows.filter((row) => row.matches(':checked'))).toHaveLength(1);
    list.getByText('Same name as a project');
    list.getByLabelText('Private');
    expect(configNow()?.isToldWhenNamed).toBeUndefined();

    fireEvent.change(screen.getByRole('searchbox', { name: 'Search channels' }), {
      target: { value: '#harbor' },
    });
    fireEvent.click(list.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Follow 2 channels' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled(), WAIT);
    expect(configNow()).toMatchObject({
      followedChannels: [
        { id: 'C-payments-api', name: 'payments-api' },
        { id: 'C-harborline-launch', name: 'harborline-launch' },
      ],
      isToldWhenNamed: true,
      hasSelectedChannels: true,
    });
  });

  it('goes on without channels when I joined none', async () => {
    stub({ channels: [] });
    show();
    paste(SECRET);
    await channelsStep();

    await screen.findByText('You have joined no channel in Slack yet.', {}, WAIT);
    fireEvent.click(screen.getByRole('button', { name: 'Continue without channels' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled(), WAIT);
    expect(configNow()).toMatchObject({ followedChannels: [], isToldWhenNamed: true });
  });

  it('draws a hundred of two thousand channels and finds the others by name', async () => {
    stub({ channels: manyChannels(2_000) });
    show();
    paste(SECRET);
    await channelsStep();

    const list = within(await screen.findByRole('list', { name: 'Channels' }));
    expect(list.getAllByRole('checkbox')).toHaveLength(100);
    screen.getByText('1900 more. Search to find one by name.');
    fireEvent.change(screen.getByRole('searchbox', { name: 'Search channels' }), {
      target: { value: 'team-1997' },
    });
    expect(list.getAllByRole('checkbox')).toHaveLength(1);
  });

  it('gives the key to Slack and to the keychain, and to nothing else', async () => {
    const spies = [vi.spyOn(console, 'log'), vi.spyOn(console, 'warn'), vi.spyOn(console, 'error')];
    stub();
    show();
    paste(SECRET);
    await channelsStep();

    const holders = storySpies.tauriInvoke.mock.calls
      .filter((call) => JSON.stringify(call).includes(SECRET))
      .map(([command]) => command);
    expect(holders).toEqual(['slack_token_proof', 'slack_connect']);
    expect(JSON.stringify(useAppStore.getState())).not.toContain(SECRET);
    expect(document.body.innerHTML).not.toContain(SECRET);
    expect(
      JSON.stringify(
        await rowsOf({ sql: 'SELECT * FROM integration_bindings, integration_credentials' }),
      ),
    ).not.toContain(SECRET);
    for (const spy of spies) {
      expect(JSON.stringify(spy.mock.calls)).not.toContain(SECRET);
      spy.mockRestore();
    }
  });
});

describe('connect again', () => {
  const followedChannels = [{ id: 'C-payments-api', name: 'payments-api' }];

  it('keeps the old key and its channels while the new one is refused', async () => {
    await hold({ followedChannels });
    const before = await rowsOf({ sql: 'SELECT * FROM integration_bindings' });
    stub({
      handlers: {
        slack_token_proof: () => {
          throw REVOKED;
        },
      },
    });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'I have a key' }));
    paste(SECRET);

    await screen.findByText("Slack doesn't know this key", {}, WAIT);
    expect(await rowsOf({ sql: 'SELECT * FROM integration_bindings' })).toEqual(before);
    expect(configNow()?.followedChannels).toEqual(followedChannels);
    expect(storySpies.tauriInvoke.mock.calls.map(([command]) => command)).not.toContain(
      'integration_binding_replace_secret',
    );
    expect(document.body.textContent).not.toContain('stand-in');
  });

  it('says it when an admin has to say yes, and goes on with public channels', async () => {
    stub({
      handlers: {
        slack_token_proof: () => {
          throw NEEDS_ADMIN;
        },
      },
    });
    show();
    paste(SECRET);

    await screen.findByText(
      'Your admin has to say yes. You can go on with public channels.',
      {},
      WAIT,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Create it in Slack' }));
    await waitFor(() => expect(openedScopes()).toEqual(OLD_SCOPES));
  });

  it('keeps my channels and asks once about my name', async () => {
    await hold({ followedChannels, includePrivate: true });
    stub();
    show();
    fireEvent.click(screen.getByRole('button', { name: 'I have a key' }));
    paste(SECRET);
    await channelsStep();

    fireEvent.click(screen.getByRole('switch', { name: 'Tell me when someone names me' }));
    fireEvent.click(await screen.findByRole('button', { name: 'Follow 1 channel' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled(), WAIT);
    expect(configNow()).toMatchObject({ followedChannels, isToldWhenNamed: false });
  });

  it('asks for the channels again when the key is of another person', async () => {
    await hold({ followedChannels, isToldWhenNamed: true });
    const { teamId, userId } = aSlackBinding({ workspaceId }).config;
    const lastTs = '1700000000.000100';
    await markTeamThreadsSeen({
      db: storySqlite(),
      person: { source: 'slack', teamId, userId },
      threads: [{ channelId: 'C-payments-api', threadTs: lastTs, lastTs }],
      now: 1,
    });
    stub({ userId: 'U-OTHER', channels: [channel({ name: 'general' })] });
    show();
    fireEvent.click(screen.getByRole('button', { name: 'I have a key' }));
    paste(SECRET);
    fireEvent.click(await screen.findByRole('button', { name: 'Use robin' }, WAIT));
    await channelsStep();

    expect(configNow()).toMatchObject({ userId: 'U-OTHER', followedChannels: [] });
    expect(screen.getByRole('button', { name: 'Follow channels' }).hasAttribute('disabled')).toBe(
      true,
    );
    expect(await rowsOf({ sql: 'SELECT user_id, last_ts FROM team_marks' })).toEqual([
      { user_id: userId, last_ts: lastTs },
    ]);
  });
});

describe('the channels of a key', () => {
  it('stay ticked with the reason under them when they are not saved', async () => {
    stub();
    show();
    paste(SECRET);
    await channelsStep();
    const follow = await screen.findByRole('button', { name: 'Follow 1 channel' }, WAIT);
    const credentials = await listIntegrationCredentials(storySqlite());
    await storySqlite().execute('DELETE FROM integration_bindings');
    await storySqlite().execute('DELETE FROM integration_credentials');

    fireEvent.click(follow);
    await screen.findByText("Couldn't save the Slack setting, it stays as it was", {}, WAIT);
    expect(onDone).not.toHaveBeenCalled();
    expect(configNow()?.followedChannels).toEqual([]);
    screen.getByRole('checkbox', { name: /payments-api/, checked: true });

    for (const credential of credentials) {
      await upsertIntegrationCredential(storySqlite(), credential);
    }
    fireEvent.click(screen.getByRole('button', { name: 'Follow 1 channel' }));
    await waitFor(() => expect(onDone).toHaveBeenCalled(), WAIT);
    expect(configNow()?.followedChannels).toEqual([{ id: 'C-payments-api', name: 'payments-api' }]);
  });

  it('come with what the key reads, when it holds less than was asked', async () => {
    stub({ scopes: [...OLD_SCOPES, 'im:read', 'im:history', 'mpim:read', 'mpim:history'] });
    show();
    paste(SECRET);
    await channelsStep();

    screen.getByText('It reads public channels and direct messages.');
  });

  it('says when Slack does not give them, and Retry asks again', async () => {
    let isAnswering = false;
    stub({
      handlers: {
        slack_list_channels: () => {
          if (!isAnswering) {
            throw { kind: 'http', message: 'offline' };
          }
          return [channel({ name: 'payments-api' })];
        },
      },
    });
    show();
    paste(SECRET);
    await screen.findByText("Slack didn't give your channels", {}, WAIT);

    isAnswering = true;
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    await screen.findByText('#payments-api', {}, WAIT);
  });
});
