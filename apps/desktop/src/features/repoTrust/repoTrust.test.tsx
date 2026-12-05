// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { brandId, type ProjectId, type WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import {
  buildStoryProject,
  importStore,
  resetStoryStore,
  storySpies,
  stubStoryInvoke,
  STORE_IMPORT_TIMEOUT_MS,
  type StoryStore,
} from '../../store/storyHarness';
import type { ReportErrorParams } from '../../store/slices/notifications/reportError';
import type { RepoInspection } from './types';
import { RepoTrustSection } from '../settings/components/SettingsStudio/RepoTrustSection';
import { decideRepoTrust } from './decideRepoTrust';
import { repoTrustNoteOf } from './repoTrustNoteOf';
import { seedRepoTrust } from './seedRepoTrust';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
const deleteSetting = vi.hoisted(() => vi.fn(async (_db: unknown, _key: string) => undefined));
vi.mock('@goodboy/db', async () =>
  (await import('../../store/storyHarness')).dbModuleMock({ deleteSetting }),
);

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const LEDGER = buildStoryProject({
  id: brandId<ProjectId>({ value: 'project-ledger-core' }),
  workspaceId: WORKSPACE,
  name: 'ledger-core',
  rootPath: '/mock/ledger-core',
  kind: 'repo',
});
const NOTIFY = buildStoryProject({
  id: brandId<ProjectId>({ value: 'project-notify-relay' }),
  workspaceId: WORKSPACE,
  name: 'notify-relay',
  rootPath: '/mock/notify-relay',
  kind: 'repo',
});

const ask = (repoKey: string): RepoInspection => ({
  repoKey,
  state: 'ask',
  files: ['.claude/settings.json'],
  digest: `digest-${repoKey}`,
});

let useAppStore: StoryStore;
let settings: Map<string, string>;
let inspections: Map<string, RepoInspection>;
let applied: Array<ReadonlyArray<unknown>>;

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  settings = new Map();
  inspections = new Map();
  applied = [];
  storySpies.getSetting.mockImplementation(async (_db, key) => settings.get(key) ?? null);
  storySpies.setSetting.mockImplementation(async (_db, key, value) => {
    settings.set(key, value);
  });
  storySpies.listWorkspaces.mockResolvedValue([aWorkspace({ id: WORKSPACE })]);
  storySpies.listProjectsForWorkspace.mockResolvedValue([LEDGER, NOTIFY]);
  stubStoryInvoke({
    repo_trust_inspect: async ({ path }: { path: string }) =>
      inspections.get(path) ?? { repoKey: path, state: 'none', files: [], digest: null },
    repo_trust_apply: async ({ entries }: { entries: ReadonlyArray<unknown> }) => {
      applied.push(entries);
    },
  });
});

afterEach(() => {
  cleanup();
  deleteSetting.mockClear();
});

describe('upgrade seeding', () => {
  it('trusts the config projects already ship, tells the owner once and never asks again', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));

    expect(await seedRepoTrust()).toBe(1);
    expect(JSON.parse(settings.get('repo_trust.entries') ?? '[]')).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
    expect(applied).toHaveLength(1);
    expect(settings.get('repo_trust.notice')).toBe('1');
    expect(settings.get('repo_trust.seeded')).toBe('1');

    inspections.set('/mock/notify-relay', ask('notify-relay'));
    expect(await seedRepoTrust()).toBe(0);
    expect(applied).toHaveLength(1);
  });

  it('seeds nothing and shows no notice on a machine without projects that ship config', async () => {
    expect(await seedRepoTrust()).toBe(0);
    expect(settings.has('repo_trust.notice')).toBe(false);
    expect(settings.get('repo_trust.seeded')).toBe('1');
  });
});

describe('a trust decision', () => {
  it('replaces the record of the same content and pushes the list to the shell', async () => {
    await decideRepoTrust({ inspection: ask('ledger-core'), isTrusted: false });
    await decideRepoTrust({ inspection: ask('ledger-core'), isTrusted: true });

    const stored = JSON.parse(settings.get('repo_trust.entries') ?? '[]');
    expect(stored).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
    expect(applied.at(-1)).toEqual(stored);
  });

  it('leaves the shell untouched when the record could not be saved', async () => {
    storySpies.setSetting.mockRejectedValueOnce(new Error('disk full'));

    await expect(
      decideRepoTrust({ inspection: ask('ledger-core'), isTrusted: true }),
    ).rejects.toThrow('disk full');
    expect(applied).toHaveLength(0);
  });
});

describe('Repository agent config', () => {
  const open = () => render(<RepoTrustSection workspaceId={WORKSPACE} />);

  beforeEach(() => {
    useAppStore.setState({ projects: [LEDGER, NOTIFY] });
  });

  it('lists only repositories that ship config and loads it after Trust this config', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));
    open();

    await screen.findByText(/ledger-core: its agent config is new or changed/);
    expect(screen.queryByText(/notify-relay/)).toBeNull();

    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'trusted' });
    fireEvent.click(screen.getByRole('button', { name: 'Trust this config' }));

    await screen.findByRole('button', { name: 'Stop trusting' });
    await screen.findByText(/ledger-core: its agent config loads/);
    expect(applied.at(-1)).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
  });

  it('keeps the old state and offers a retry when the decision fails', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));
    const reportError = vi.fn(async (_params: ReportErrorParams) => undefined);
    useAppStore.setState({ reportError });
    storySpies.setSetting.mockRejectedValueOnce(new Error('disk full'));
    open();

    fireEvent.click(await screen.findByRole('button', { name: 'Trust this config' }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    screen.getByRole('button', { name: 'Trust this config' });
    expect(applied).toHaveLength(0);

    expect(await reportError.mock.calls[0]?.[0].retry?.()).toBe(true);
    expect(applied).toHaveLength(1);
  });

  it('never offers trust for a fork branch', async () => {
    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'fork' });
    open();

    await screen.findByText(/a fork branch never loads its agent config/);
    expect(screen.queryByRole('button', { name: 'Trust this config' })).toBeNull();
  });

  it('shows the upgrade notice until it is dismissed', async () => {
    settings.set('repo_trust.notice', '1');
    open();

    await screen.findByText('Your projects keep their agent config.');
    fireEvent.click(screen.getByRole('button', { name: 'Dismiss notice' }));
    expect(screen.queryByText('Your projects keep their agent config.')).toBeNull();
    expect(deleteSetting).toHaveBeenCalledWith(expect.anything(), 'repo_trust.notice');
  });
});

describe('the note a turn shows', () => {
  it('speaks only when the repository config was held back', () => {
    expect(repoTrustNoteOf({ inspection: ask('ledger-core') })).toContain("didn't load");
    expect(repoTrustNoteOf({ inspection: { ...ask('x'), state: 'fork' } })).toContain('fork');
    expect(repoTrustNoteOf({ inspection: { ...ask('x'), state: 'trusted' } })).toBeNull();
    expect(repoTrustNoteOf({ inspection: null })).toBeNull();
  });
});
