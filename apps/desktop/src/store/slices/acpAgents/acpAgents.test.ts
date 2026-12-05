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
import { MODEL_CATALOGS, acpRunOf, providerFlags } from '@goodboy/core/providers';
import { listAcpAgents } from '@goodboy/db/acp-agent';
import {
  importStore,
  injectDbFault,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../storyHarness';

let useAppStore: StoryStore;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  await openStorySqlite();
  stubStoryInvoke({});
  useAppStore.setState({ refreshProviders: vi.fn(async () => undefined) });
  await useAppStore.getState().loadAcpAgents();
});

const add = () =>
  useAppStore.getState().addAcpAgent({
    name: 'Northwind agent',
    command: 'notify-relay',
    argsText: '--stdio --profile "ledger core"',
  });

describe('agents you run in the real store', () => {
  it('saves the agent, opens its catalog row and reads it as a generic agent', async () => {
    const agent = await add();

    const stored = await listAcpAgents({ db: storySqlite() });
    expect(stored).toEqual([
      expect.objectContaining({
        name: 'Northwind agent',
        command: 'notify-relay',
        args: ['--stdio', '--profile', 'ledger core'],
      }),
    ]);
    expect(useAppStore.getState().acpAgents).toHaveLength(1);
    expect(MODEL_CATALOGS.acp.map((model) => model.label)).toEqual(['Northwind agent']);
    const run = acpRunOf({ model: MODEL_CATALOGS.acp[0]?.key ?? '' });
    expect(run).toMatchObject({
      agentId: agent.id,
      command: 'notify-relay',
      args: ['--stdio', '--profile', 'ledger core'],
    });
    expect(providerFlags({ id: 'acp' }).hasAcpAgent).toBe(true);
    expect(useAppStore.getState().refreshProviders).toHaveBeenCalled();
  });

  it('refuses an empty name or a broken command before anything is saved', async () => {
    await expect(
      useAppStore.getState().addAcpAgent({ name: ' ', command: 'notify-relay', argsText: '' }),
    ).rejects.toThrow('Give the agent a name.');
    await expect(
      useAppStore.getState().addAcpAgent({ name: 'Acme', command: ' ', argsText: '' }),
    ).rejects.toThrow();

    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);
    expect(useAppStore.getState().acpAgents).toEqual([]);
  });

  it('keeps the old state and shows the error when the database write fails', async () => {
    injectDbFault({ match: /INSERT INTO acp_agents/, message: 'disk full' });

    await expect(add()).rejects.toThrow('disk full');

    expect(useAppStore.getState().acpAgents).toEqual([]);
    expect(MODEL_CATALOGS.acp).toEqual([]);
  });

  it('removes the agent from the database, the store and the picker, then lets it be added again', async () => {
    const agent = await add();

    await useAppStore.getState().removeAcpAgent({ id: agent.id });

    expect(await listAcpAgents({ db: storySqlite() })).toEqual([]);
    expect(MODEL_CATALOGS.acp).toEqual([]);
    expect(acpRunOf({ model: `${agent.id}/agent` })).toBeNull();

    await add();
    expect(MODEL_CATALOGS.acp).toHaveLength(1);
  });

  it('loads the saved agents again after a restart', async () => {
    await add();
    useAppStore.setState({ acpAgents: [] });

    await useAppStore.getState().loadAcpAgents();

    expect(useAppStore.getState().acpAgents).toHaveLength(1);
    expect(MODEL_CATALOGS.acp).toHaveLength(1);
  });
});
