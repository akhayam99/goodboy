// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type IntegrationCredentialId, type WorkspaceId } from '@goodboy/types';
import { insertWorkspace } from '@goodboy/db';
import { aWorkspace } from '@goodboy/types/testing';
import { aSlackBinding } from '../../../features/integrations/slack/testing/aSlackBinding';
import { teamWayKeyOf } from '../../../features/team/way/teamWayKeyOf';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  rowsOf,
  storySpies,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../storyHarness';

const WORKSPACE_ID = brandId<WorkspaceId>({ value: 'harborline' });
const CONFIG = {
  userName: 'Platform Lead',
  userId: '7',
  username: 'platform-lead',
  host: 'https://gitlab.com',
  scopes: ['read_api'],
  endsAt: '2027-12-12',
};
const NEW_KEY = {
  kind: 'new',
  secret: 'stand-in-one',
  label: 'Platform Lead',
  account: 'https://gitlab.com',
  replacesId: null,
} as const;

const WAY_KEY = teamWayKeyOf({ person: { teamId: 'T-harborline', userId: 'U-ME' } });

let useAppStore: StoryStore;

const store = () => useAppStore.getState();

type RenewParams = {
  readonly credentialId?: IntegrationCredentialId;
};

const renewKey = ({ credentialId = bindingOf()?.credentialId }: RenewParams = {}) => {
  if (credentialId === undefined) {
    throw new Error('the first save left no binding');
  }
  return { kind: 'renew', secret: 'stand-in-two', credentialId } as const;
};

const bindingOf = () => useAppStore.getState().workspaceIntegrations[WORKSPACE_ID]?.[0];

const save = (
  params: Partial<Parameters<ReturnType<StoryStore['getState']>['saveToolConnection']>[0]> = {},
) =>
  useAppStore.getState().saveToolConnection({
    workspaceId: WORKSPACE_ID,
    provider: 'gitlab',
    config: CONFIG,
    key: NEW_KEY,
    ...params,
  });

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  await insertWorkspace({
    db: storySqlite(),
    workspace: aWorkspace({ id: WORKSPACE_ID, name: 'Harborline' }),
  });
  stubStoryInvoke({ gitlab_connect: null, integration_binding_replace_secret: null });
});

describe('saveToolConnection', () => {
  it('writes the account, its rights and its end, and never the key', async () => {
    await save();

    const rows = await rowsOf({ sql: 'SELECT * FROM integration_bindings' });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).toContain('2027-12-12');
    expect(JSON.stringify(rows)).not.toContain(NEW_KEY.secret);
    expect(useAppStore.getState().integrationCredentials[0]?.account).toBe('https://gitlab.com');
    const credentialId = bindingOf()?.credentialId ?? '';
    expect(
      Object.entries(useAppStore.getState().integrationKeyChecks).map(([id, { status }]) => [
        id,
        status,
      ]),
    ).toEqual([[credentialId, 'works']]);
  });

  it('asks Team for a new look when the key of Slack is renewed in its place', async () => {
    stubStoryInvoke({
      slack_connect: null,
      gitlab_connect: null,
      integration_binding_replace_secret: null,
    });
    const { config } = aSlackBinding({ workspaceId: WORKSPACE_ID });
    await save({ provider: 'slack', config });
    const looks = () => useAppStore.getState().teamLooks[WORKSPACE_ID] ?? 0;
    const before = looks();

    await save({ provider: 'slack', config, key: renewKey() });

    expect(looks()).toBe(before + 1);
    await save();
    expect(looks()).toBe(before + 1);
  });

  it.each([
    ['keeps a reply I was writing when Slack is still the same person', {}, 1],
    ['drops a reply I was writing when Slack is now somebody else', { userId: 'U-OMAR' }, 0],
    ['drops a reply I was writing when it is another Slack', { teamId: 'T-northwind' }, 0],
  ])('%s', async (_what, change, kept) => {
    stubStoryInvoke({ slack_connect: null, integration_binding_replace_secret: null });
    const { config } = aSlackBinding({ workspaceId: WORKSPACE_ID });
    await save({ provider: 'slack', config });
    const thread = { workspaceId: WORKSPACE_ID, channelId: 'C1', threadTs: '1.0' };
    useAppStore.getState().writeTeamReply({ ...thread, text: 'half a line' });
    useAppStore.setState({ teamReactions: { [`${WORKSPACE_ID}:C1:1.0:1.0:tada`]: true } });

    await save({ provider: 'slack', config: { ...config, ...change }, key: renewKey() });

    const { teamReplies, teamReactions } = useAppStore.getState();
    expect(Object.keys(teamReplies)).toHaveLength(kept);
    expect(Object.keys(teamReactions)).toHaveLength(kept);
  });

  it.each([
    ['keeps how I write while Slack is the same person', {}, true],
    ['forgets how I write when Slack is now somebody else', { userId: 'U-OMAR' }, false],
  ])('%s', async (_what, change, isKept) => {
    stubStoryInvoke({ slack_connect: null, integration_binding_replace_secret: null });
    const { config } = aSlackBinding({ workspaceId: WORKSPACE_ID });
    await save({ provider: 'slack', config });
    await store().saveSetting(WAY_KEY, 'short');

    await save({ provider: 'slack', config: { ...config, ...change }, key: renewKey() });
    await store().forgetTeamWays();

    expect(await store().loadSetting(WAY_KEY)).toBe(isKept ? 'short' : null);
  });

  it('forgets how I write when Slack is disconnected', async () => {
    stubStoryInvoke({ slack_connect: null });
    const { config } = aSlackBinding({ workspaceId: WORKSPACE_ID });
    await save({ provider: 'slack', config });
    await store().saveSetting(WAY_KEY, 'short');

    await store().disconnectIntegration({ workspaceId: WORKSPACE_ID, provider: 'slack' });

    expect(await store().loadSetting(WAY_KEY)).toBeNull();
    expect(store().settings[WAY_KEY]).toBeUndefined();
  });

  it('keeps the note on screen when another workspace still holds me on Slack', async () => {
    stubStoryInvoke({ slack_connect: null });
    const other = brandId<WorkspaceId>({ value: 'northwind' });
    const { config } = aSlackBinding({ workspaceId: WORKSPACE_ID });
    await insertWorkspace({
      db: storySqlite(),
      workspace: aWorkspace({ id: other, slug: 'northwind' }),
    });
    await save({ provider: 'slack', config });
    await save({ workspaceId: other, provider: 'slack', config });
    await store().saveSetting(WAY_KEY, 'short');

    await store().disconnectIntegration({ workspaceId: WORKSPACE_ID, provider: 'slack' });

    expect(store().settings[WAY_KEY]).toBe('short');
    expect(await store().loadSetting(WAY_KEY)).toBe('short');
  });

  it('forgets how I write when the workspace with my Slack is merged into another', async () => {
    stubStoryInvoke({ slack_connect: null });
    const { config } = aSlackBinding({ workspaceId: WORKSPACE_ID });
    const other = aWorkspace({
      id: brandId<WorkspaceId>({ value: 'northwind' }),
      slug: 'northwind',
    });
    await insertWorkspace({ db: storySqlite(), workspace: other });
    await save({ provider: 'slack', config });
    await save({
      workspaceId: other.id,
      provider: 'slack',
      config: { ...config, userId: 'U-OMAR' },
    });
    const theirs = teamWayKeyOf({ person: { teamId: 'T-harborline', userId: 'U-OMAR' } });
    await store().saveSetting(WAY_KEY, 'short');
    await store().saveSetting(theirs, 'long');
    useAppStore.setState({ workspaces: [aWorkspace({ id: WORKSPACE_ID }), other] });

    await store().mergeWorkspaces({
      sourceWorkspaceIds: [WORKSPACE_ID],
      targetWorkspaceId: other.id,
    });

    await vi.waitFor(async () => expect(await store().loadSetting(WAY_KEY)).toBeNull());
    expect(await store().loadSetting(theirs)).toBe('long');
  });

  it('gives back a reply the old key could not send, and leaves the other refusals', async () => {
    stubStoryInvoke({ slack_connect: null, integration_binding_replace_secret: null });
    const { config } = aSlackBinding({ workspaceId: WORKSPACE_ID });
    await save({ provider: 'slack', config });
    const refused = { text: 'half a line', step: 'refused', sinceTs: '1.0', draft: null } as const;
    const right = { text: 'no right', fix: 'let-it-reply', canSendAgain: false } as const;
    const archived = { text: 'archived', fix: null, canSendAgain: false } as const;
    useAppStore.setState({
      teamReplies: {
        [`${WORKSPACE_ID}:C1:1.0`]: { ...refused, refusal: right },
        [`${WORKSPACE_ID}:C2:1.0`]: { ...refused, refusal: archived },
        'ws-other:C1:1.0': { ...refused, refusal: right },
      },
    });

    await save({ provider: 'slack', config, key: renewKey() });

    const { teamReplies } = useAppStore.getState();
    expect(teamReplies[`${WORKSPACE_ID}:C1:1.0`]).toMatchObject({
      text: 'half a line',
      step: 'writing',
      refusal: null,
    });
    expect(teamReplies[`${WORKSPACE_ID}:C2:1.0`]).toMatchObject({ step: 'refused' });
    expect(teamReplies['ws-other:C1:1.0']).toMatchObject({ step: 'refused' });
  });

  it('leaves no row behind when the keychain refuses, and a retry saves', async () => {
    stubStoryInvoke({
      gitlab_connect: () => {
        throw new Error('keychain locked');
      },
    });
    await expect(save()).rejects.toThrow('keychain locked');
    expect(await rowsOf({ sql: 'SELECT * FROM integration_bindings' })).toEqual([]);
    expect(await rowsOf({ sql: 'SELECT * FROM integration_credentials' })).toEqual([]);
    expect(bindingOf()).toBeUndefined();

    stubStoryInvoke({ gitlab_connect: null });
    await save();
    expect(bindingOf()?.provider).toBe('gitlab');
  });

  it('renews in the same place, and forgets an end the new token does not have', async () => {
    await save();
    const before = bindingOf();

    await save({
      config: { ...CONFIG, scopes: ['api'], endsAt: undefined },
      key: renewKey(),
    });

    const after = bindingOf();
    expect(after?.id).toBe(before?.id);
    expect(after?.credentialId).toBe(before?.credentialId);
    expect(after?.config).toMatchObject({ scopes: ['api'], endsAt: undefined });
    expect(storySpies.tauriInvoke).toHaveBeenCalledWith(
      'integration_binding_replace_secret',
      expect.objectContaining({ workspaceId: WORKSPACE_ID, secret: 'stand-in-two' }),
    );
  });

  it('keeps the old rights when the keychain refuses a renewed token', async () => {
    await save();
    stubStoryInvoke({
      integration_binding_replace_secret: () => {
        throw new Error('keychain locked');
      },
    });

    await expect(
      save({
        config: { ...CONFIG, scopes: ['api'] },
        key: renewKey(),
      }),
    ).rejects.toThrow('keychain locked');

    expect(bindingOf()?.config).toMatchObject({ scopes: ['read_api'] });
    const rows = await rowsOf({ sql: 'SELECT * FROM integration_bindings' });
    expect(JSON.stringify(rows)).toContain('read_api');
  });

  it('keeps the row of the database when this window did not know it', async () => {
    await save();
    const heldId = bindingOf()?.credentialId ?? null;
    useAppStore.setState({ workspaceIntegrations: {} });
    stubStoryInvoke({
      gitlab_connect: () => {
        throw new Error('keychain locked');
      },
    });

    await expect(
      save({
        config: { ...CONFIG, scopes: ['api'] },
        key: { ...NEW_KEY, replacesId: heldId },
      }),
    ).rejects.toThrow('keychain locked');

    const rows = await rowsOf({ sql: 'SELECT * FROM integration_bindings' });
    expect(rows).toHaveLength(1);
    expect(JSON.stringify(rows)).toContain('read_api');
  });

  it('leaves the other tools of the workspace alone', async () => {
    await save();
    stubStoryInvoke({ linear_connect: null });
    await save({
      provider: 'linear',
      config: { workspaceUrlKey: 'harborline', viewerUserId: 'u1', viewerName: 'Robin Hale' },
    });

    expect(
      (useAppStore.getState().workspaceIntegrations[WORKSPACE_ID] ?? [])
        .map(({ provider }) => provider)
        .sort(),
    ).toEqual(['gitlab', 'linear']);
  });

  it('refuses to renew an account that was disconnected in the meantime', async () => {
    await expect(
      save({
        key: renewKey({ credentialId: brandId<IntegrationCredentialId>({ value: 'cred-gone' }) }),
      }),
    ).rejects.toThrow('changed in the meantime');
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith(
      'integration_binding_replace_secret',
      expect.anything(),
    );
  });

  it.each(['renew', 'new'] as const)(
    'refuses a %s key when the binding points to another account by then, and writes nothing',
    async (kind) => {
      await save();
      const first = renewKey();
      await save({ key: { ...NEW_KEY, secret: 'stand-in-three', replacesId: first.credentialId } });
      const before = await rowsOf({ sql: 'SELECT * FROM integration_bindings' });
      const accounts = await rowsOf({ sql: 'SELECT id FROM integration_credentials' });
      useAppStore.setState({ workspaceIntegrations: {} });
      storySpies.tauriInvoke.mockClear();

      await expect(
        save({
          key: kind === 'renew' ? first : { ...NEW_KEY, replacesId: first.credentialId },
        }),
      ).rejects.toThrow('changed in the meantime');

      expect(await rowsOf({ sql: 'SELECT * FROM integration_bindings' })).toEqual(before);
      expect(await rowsOf({ sql: 'SELECT id FROM integration_credentials' })).toEqual(accounts);
      expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith(
        'integration_binding_replace_secret',
        expect.anything(),
      );
      expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith('gitlab_connect', expect.anything());
    },
  );

  it('links an account of this Mac to another workspace without touching its key', async () => {
    await save();
    const credentialId = bindingOf()?.credentialId;
    const other = brandId<WorkspaceId>({ value: 'northwind' });
    await insertWorkspace({
      db: storySqlite(),
      workspace: aWorkspace({ id: other, name: 'Northwind', slug: 'northwind' }),
    });
    storySpies.tauriInvoke.mockClear();
    if (credentialId === undefined) {
      throw new Error('the first save left no binding');
    }

    await save({ workspaceId: other, key: { kind: 'saved', credentialId, replacesId: null } });

    expect(useAppStore.getState().workspaceIntegrations[other]?.[0]?.credentialId).toBe(
      credentialId,
    );
    expect(storySpies.tauriInvoke).not.toHaveBeenCalledWith('gitlab_connect', expect.anything());
  });
});
