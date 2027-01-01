// @vitest-environment happy-dom

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  act,
  cleanup,
  fireEvent,
  render,
  renderHook,
  screen,
  waitFor,
  within,
} from '@testing-library/react';
import type { MountPathOwnership } from '@goodboy/db';
import {
  brandId,
  type MountId,
  type ProjectId,
  type SessionId,
  type WorkspaceId,
} from '@goodboy/types';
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
import type { RepoInspection, TrustEntry } from './types';
import { RepoTrustSection } from '../settings/components/SettingsStudio/RepoTrustSection';
import { useRepoTrustRows } from '../settings/hooks/useRepoTrustRows';
import { decideRepoTrust } from './decideRepoTrust';
import { repoTrustNoteOf } from './repoTrustNoteOf';
import { readSetupTrust } from './readSetupTrust';
import { seedRepoTrust } from './seedRepoTrust';
import { seedSkillTrust } from './seedSkillTrust';
import { seedSetupTrust } from './seedSetupTrust';
import { trustSetup } from './trustSetup';

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../store/storyHarness')).tauriEventModuleMock(),
);
type SwapParams = {
  readonly key: string;
  readonly expected: string;
  readonly value: string;
};

type InsertParams = {
  readonly key: string;
  readonly value: string;
};

const cas = vi.hoisted(() => ({
  deleteSetting: vi.fn(async (_db: unknown, _key: string) => undefined),
  replaceSettingIfUnchanged: vi.fn(async (_db: unknown, _params: SwapParams) => false),
  insertSettingIfAbsent: vi.fn(async (_params: InsertParams) => false),
  listMountPathOwnership: vi.fn(
    async (_db: unknown): Promise<ReadonlyArray<MountPathOwnership>> => [],
  ),
}));
const deleteSetting = cas.deleteSetting;
vi.mock('@goodboy/db', async () =>
  (await import('../../store/storyHarness')).dbModuleMock({ ...cas }),
);

const ENTRIES_KEY = 'repo_trust.entries';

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

const aMountPath = (overrides: Partial<MountPathOwnership>): MountPathOwnership => ({
  mountId: brandId<MountId>({ value: 'mount-ledger-core' }),
  sessionId: brandId<SessionId>({ value: 'session-ledger-core' }),
  workspaceId: WORKSPACE,
  projectId: LEDGER.id,
  worktreePath: '/mock/worktrees/ledger-core',
  branch: 'fix-rounding',
  revision: 1,
  isSessionDeleted: false,
  isSessionArchived: false,
  ...overrides,
});

const ask = (repoKey: string): RepoInspection => ({
  repoKey,
  state: 'ask',
  files: ['.claude/settings.json'],
  digest: `digest-${repoKey}`,
  digestBeforeSkills: `digest-${repoKey}`,
  isOutside: false,
  isTextHeld: false,
  hasHeldSkills: false,
  hasHeldAgents: false,
});

let useAppStore: StoryStore;
let settings: Map<string, string>;
let inspections: Map<string, RepoInspection>;
let applied: Array<ReadonlyArray<unknown>>;

const storedEntries = (): ReadonlyArray<unknown> => JSON.parse(settings.get(ENTRIES_KEY) ?? '[]');

const swapSetting = async (_db: unknown, { key, expected, value }: SwapParams) => {
  if (settings.get(key) !== expected) {
    return false;
  }
  settings.set(key, value);
  return true;
};

const insertSetting = async ({ key, value }: InsertParams) => {
  if (settings.has(key)) {
    return false;
  }
  settings.set(key, value);
  return true;
};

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
  cas.replaceSettingIfUnchanged.mockReset();
  cas.replaceSettingIfUnchanged.mockImplementation(swapSetting);
  cas.listMountPathOwnership.mockResolvedValue([]);
  cas.insertSettingIfAbsent.mockReset();
  cas.insertSettingIfAbsent.mockImplementation(insertSetting);
  storySpies.listWorkspaces.mockResolvedValue([aWorkspace({ id: WORKSPACE })]);
  storySpies.listProjectsForWorkspace.mockResolvedValue([LEDGER, NOTIFY]);
  stubStoryInvoke({
    repo_trust_inspect: async ({ path }: { path: string }) =>
      inspections.get(path) ?? {
        repoKey: path,
        state: 'none',
        files: [],
        digest: null,
        digestBeforeSkills: null,
        isOutside: false,
        isTextHeld: false,
        hasHeldSkills: false,
        hasHeldAgents: false,
      },
    repo_trust_apply: async () => {
      applied.push(storedEntries());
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

  it('keeps seeding open while an inspection failed, so the next boot trusts the rest', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));
    stubStoryInvoke({
      repo_trust_inspect: async ({ path }: { path: string }) => {
        if (path === '/mock/notify-relay') {
          throw new Error('git is busy');
        }
        return inspections.get(path);
      },
    });

    expect(await seedRepoTrust()).toBe(1);
    expect(settings.has('repo_trust.seeded')).toBe(false);

    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'trusted' });
    inspections.set('/mock/notify-relay', ask('notify-relay'));
    stubStoryInvoke({
      repo_trust_inspect: async ({ path }: { path: string }) => inspections.get(path),
    });

    expect(await seedRepoTrust()).toBe(1);
    expect(storedEntries()).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
      { repoKey: 'notify-relay', digest: 'digest-notify-relay', isTrusted: true },
    ]);
    expect(settings.get('repo_trust.seeded')).toBe('1');
  });

  it('seeds nothing and shows no notice on a machine without projects that ship config', async () => {
    expect(await seedRepoTrust()).toBe(0);
    expect(settings.has('repo_trust.notice')).toBe(false);
    expect(settings.get('repo_trust.seeded')).toBe('1');
  });
});

describe('the setup of a new folder', () => {
  const LEDGER_PATH = '/mock/ledger-core';
  const NOTIFY_PATH = '/mock/notify-relay';

  it('stays allowed for the projects that were here before, asked or not, and only once', async () => {
    inspections.set(LEDGER_PATH, ask('ledger-core'));
    await seedRepoTrust();
    inspections.set(LEDGER_PATH, { ...ask('ledger-core'), state: 'trusted' });

    await seedSetupTrust();

    expect(await readSetupTrust({ path: LEDGER_PATH })).toBe('trusted');
    expect(await readSetupTrust({ path: NOTIFY_PATH })).toBe('trusted');
    expect(await readSetupTrust({ path: '/mock/payments-api' })).toBe('waits');

    storySpies.listProjectsForWorkspace.mockResolvedValue([
      LEDGER,
      { ...NOTIFY, rootPath: '/mock/payments-api' },
    ]);
    await seedSetupTrust();
    expect(await readSetupTrust({ path: '/mock/payments-api' })).toBe('waits');
  });

  it('never turns a refusal or an open question into a yes on the upgrade', async () => {
    inspections.set(LEDGER_PATH, { ...ask('ledger-core'), state: 'declined' });
    inspections.set(NOTIFY_PATH, ask('notify-relay'));

    await seedSetupTrust();

    expect(await readSetupTrust({ path: LEDGER_PATH })).toBe('waits');
    expect(await readSetupTrust({ path: NOTIFY_PATH })).toBe('waits');
  });

  it('comes with trust in the repository and goes when the person stops trusting it', async () => {
    inspections.set(LEDGER_PATH, ask('ledger-core'));
    expect(await readSetupTrust({ path: LEDGER_PATH })).toBe('waits');

    await decideRepoTrust({
      path: '/mock/ledger-core',
      inspection: ask('ledger-core'),
      isTrusted: true,
    });
    expect(await readSetupTrust({ path: LEDGER_PATH })).toBe('trusted');

    await decideRepoTrust({
      path: '/mock/ledger-core',
      inspection: ask('ledger-core'),
      isTrusted: false,
    });
    expect(await readSetupTrust({ path: LEDGER_PATH })).toBe('waits');

    await trustSetup({ path: LEDGER_PATH });
    expect(await readSetupTrust({ path: LEDGER_PATH })).toBe('trusted');
  });

  it('is never allowed for code from outside, nor remembered from it', async () => {
    await decideRepoTrust({
      path: '/mock/ledger-core',
      inspection: ask('ledger-core'),
      isTrusted: true,
    });
    inspections.set(LEDGER_PATH, { ...ask('ledger-core'), isOutside: true });

    await trustSetup({ path: LEDGER_PATH });

    expect(await readSetupTrust({ path: LEDGER_PATH })).toBe('outside');
    expect(storedEntries()).toHaveLength(1);
  });
});

describe('skills that count since this version', () => {
  const LEDGER_PATH = '/mock/ledger-core';
  const NOTIFY_PATH = '/mock/notify-relay';
  const COPY_PATH = '/mock/worktrees/ledger-core-fix';
  const withSkill = (repoKey: string): RepoInspection => ({
    ...ask(repoKey),
    files: ['.claude/skills/relay/SKILL.md'],
    digest: `skill-${repoKey}`,
  });
  const store = (...entries: ReadonlyArray<TrustEntry>) => {
    settings.set(ENTRIES_KEY, JSON.stringify(entries));
  };

  beforeEach(() => {
    cas.listMountPathOwnership.mockResolvedValue([]);
  });

  it('carries the answer the person gave, a yes and a no, and asks about nothing twice', async () => {
    store(
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
      { repoKey: 'notify-relay', digest: 'digest-notify-relay', isTrusted: false },
      { repoKey: 'notify-relay', digest: 'setup', isTrusted: true },
    );
    inspections.set(LEDGER_PATH, withSkill('ledger-core'));
    inspections.set(NOTIFY_PATH, withSkill('notify-relay'));

    await seedSkillTrust();

    expect(storedEntries()).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
      { repoKey: 'ledger-core', digest: 'skill-ledger-core', isTrusted: true },
      { repoKey: 'notify-relay', digest: 'digest-notify-relay', isTrusted: false },
      { repoKey: 'notify-relay', digest: 'skill-notify-relay', isTrusted: false },
      { repoKey: 'notify-relay', digest: 'setup', isTrusted: true },
    ]);
    expect(await readSetupTrust({ path: NOTIFY_PATH })).toBe('trusted');
  });

  it('trusts the skills of a repository that had only a yes to its setup', async () => {
    store({ repoKey: 'ledger-core', digest: 'setup', isTrusted: true });
    inspections.set(LEDGER_PATH, { ...withSkill('ledger-core'), digestBeforeSkills: null });

    await seedSkillTrust();

    expect(storedEntries()).toContainEqual({
      repoKey: 'ledger-core',
      digest: 'skill-ledger-core',
      isTrusted: true,
    });
  });

  it('carries the answer to the folders of open sessions too', async () => {
    store({ repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true });
    inspections.set(COPY_PATH, { ...withSkill('ledger-core'), digest: 'skill-of-the-copy' });
    cas.listMountPathOwnership.mockResolvedValue([
      aMountPath({ worktreePath: COPY_PATH }),
      aMountPath({ worktreePath: '/mock/worktrees/gone', isSessionDeleted: true }),
    ]);

    await seedSkillTrust();

    expect(storedEntries()).toContainEqual({
      repoKey: 'ledger-core',
      digest: 'skill-of-the-copy',
      isTrusted: true,
    });
  });

  it('never answers for a repository nobody answered for, nor for code from outside', async () => {
    store({ repoKey: 'notify-relay', digest: 'digest-notify-relay', isTrusted: true });
    inspections.set(LEDGER_PATH, withSkill('ledger-core'));
    inspections.set(NOTIFY_PATH, { ...withSkill('notify-relay'), state: 'fork', isOutside: true });

    await seedSkillTrust();

    expect(storedEntries()).toEqual([
      { repoKey: 'notify-relay', digest: 'digest-notify-relay', isTrusted: true },
    ]);
  });

  it('carries the answer to a folder cut later, which holds only what git tracks', async () => {
    store({ repoKey: 'ledger-core', digest: 'digest-of-a-new-folder', isTrusted: true });
    const fresh = {
      ...withSkill('ledger-core'),
      digest: 'skill-of-a-new-folder',
      digestBeforeSkills: 'digest-of-a-new-folder',
    };
    stubStoryInvoke({
      repo_trust_inspect: async ({ isNewFolder }: { isNewFolder: boolean }) =>
        isNewFolder ? fresh : withSkill('ledger-core'),
    });

    await seedSkillTrust();

    expect(storedEntries()).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-of-a-new-folder', isTrusted: true },
      { repoKey: 'ledger-core', digest: 'skill-of-a-new-folder', isTrusted: true },
    ]);
  });

  it('stays open while an inspection failed, so the next launch carries the rest', async () => {
    store({ repoKey: 'notify-relay', digest: 'digest-notify-relay', isTrusted: true });
    stubStoryInvoke({
      repo_trust_inspect: async () => {
        throw new Error('git is busy');
      },
    });
    await seedSkillTrust();
    expect(settings.has('repo_trust.skills_seeded')).toBe(false);

    stubStoryInvoke({ repo_trust_inspect: async () => withSkill('notify-relay') });
    await seedSkillTrust();
    expect(storedEntries()).toHaveLength(2);
    expect(settings.get('repo_trust.skills_seeded')).toBe('1');
  });

  it('runs once, so a skill that arrives later always asks', async () => {
    store({ repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true });
    await seedSkillTrust();
    inspections.set(LEDGER_PATH, withSkill('ledger-core'));

    await seedSkillTrust();

    expect(storedEntries()).toHaveLength(1);
  });
});

describe('a trust decision', () => {
  const PATH = '/mock/ledger-core';
  const foldersAre = ({ main, fresh }: { main: RepoInspection; fresh: RepoInspection }) => {
    stubStoryInvoke({
      repo_trust_inspect: async ({ isNewFolder }: { isNewFolder: boolean }) =>
        isNewFolder ? fresh : main,
      repo_trust_apply: async () => undefined,
    });
  };

  it('also answers for the folder git would cut from what was shown', async () => {
    const main = ask('ledger-core');
    foldersAre({ main, fresh: { ...main, digest: 'digest-of-a-new-folder' } });

    await decideRepoTrust({ path: PATH, inspection: main, isTrusted: true });

    expect(storedEntries()).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-of-a-new-folder', isTrusted: true },
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
  });

  it('looks at the shown folder last, so a change in between covers nothing new', async () => {
    const main = ask('ledger-core');
    const isChanged = { current: false };
    stubStoryInvoke({
      repo_trust_inspect: async ({ isNewFolder }: { isNewFolder: boolean }) => {
        if (isNewFolder) {
          await Promise.resolve();
          isChanged.current = true;
          return { ...main, digest: 'digest-of-a-new-folder' };
        }
        return isChanged.current ? { ...main, digest: 'changed' } : main;
      },
      repo_trust_apply: async () => undefined,
    });

    await decideRepoTrust({ path: PATH, inspection: main, isTrusted: true });

    expect(storedEntries()).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
  });

  it('covers only what was shown when the folder changed since', async () => {
    const shown = ask('ledger-core');
    const main = { ...shown, digest: 'changed' };
    foldersAre({ main, fresh: { ...main, digest: 'changed-too' } });

    await decideRepoTrust({ path: PATH, inspection: shown, isTrusted: true });

    expect(storedEntries()).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
  });

  it('replaces the record of the same content and pushes the list to the shell', async () => {
    await decideRepoTrust({
      path: '/mock/ledger-core',
      inspection: ask('ledger-core'),
      isTrusted: false,
    });
    await decideRepoTrust({
      path: '/mock/ledger-core',
      inspection: ask('ledger-core'),
      isTrusted: true,
    });

    const stored = JSON.parse(settings.get('repo_trust.entries') ?? '[]');
    expect(stored).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
    expect(applied.at(-1)).toEqual(stored);
  });

  it('never restores trust another window revoked while this one was saving', async () => {
    await decideRepoTrust({
      path: '/mock/ledger-core',
      inspection: ask('ledger-core'),
      isTrusted: true,
    });
    cas.replaceSettingIfUnchanged.mockImplementationOnce(async (db, params) => {
      settings.set(
        ENTRIES_KEY,
        JSON.stringify([
          { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: false },
        ]),
      );
      return swapSetting(db, params);
    });

    await decideRepoTrust({
      path: '/mock/notify-relay',
      inspection: ask('notify-relay'),
      isTrusted: true,
    });

    const expected = [
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: false },
      { repoKey: 'notify-relay', digest: 'digest-notify-relay', isTrusted: true },
    ];
    expect(storedEntries()).toEqual(expected);
    expect(applied.at(-1)).toEqual(expected);
  });

  it('gives up without overwriting when another window wins twice', async () => {
    await decideRepoTrust({
      path: '/mock/ledger-core',
      inspection: ask('ledger-core'),
      isTrusted: false,
    });
    cas.replaceSettingIfUnchanged.mockResolvedValue(false);

    await expect(
      decideRepoTrust({
        path: '/mock/ledger-core',
        inspection: ask('ledger-core'),
        isTrusted: true,
      }),
    ).rejects.toThrow('Another window changed the trusted repositories');
    expect(storedEntries()).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: false },
    ]);
    expect(applied).toHaveLength(1);
  });

  it('leaves the shell untouched when the record could not be saved', async () => {
    cas.insertSettingIfAbsent.mockRejectedValueOnce(new Error('disk full'));

    await expect(
      decideRepoTrust({
        path: '/mock/ledger-core',
        inspection: ask('ledger-core'),
        isTrusted: true,
      }),
    ).rejects.toThrow('disk full');
    expect(applied).toHaveLength(0);
  });
});

describe('Trusted repositories', () => {
  const open = () => render(<RepoTrustSection workspaceId={WORKSPACE} />);

  beforeEach(() => {
    useAppStore.setState({ projects: [LEDGER, NOTIFY] });
  });

  it('lists only repositories that ship config and loads it after you looked and trusted', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));
    open();

    await screen.findByText(/Its agent config is new or changed/);
    expect(screen.queryByText(/notify-relay/)).toBeNull();

    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'trusted' });
    fireEvent.click(screen.getByRole('button', { name: 'Look and trust' }));
    fireEvent.click(screen.getByRole('button', { name: /^Trust / }));

    await screen.findByRole('button', { name: 'Stop trusting' });
    await screen.findByText(/^Its agent config loads/, { selector: 'span' });
    expect(applied.at(-1)).toEqual([
      { repoKey: 'ledger-core', digest: 'digest-ledger-core', isTrusted: true },
    ]);
  });

  it('keeps the ones you refused, the new ones and forks out of the trusted list', async () => {
    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'trusted' });
    inspections.set('/mock/notify-relay', { ...ask('notify-relay'), state: 'declined' });
    open();

    const trusted = await screen.findByRole('region', { name: 'Trusted repositories' });
    await within(trusted).findByText('ledger-core');
    expect(within(trusted).queryByText('notify-relay')).toBeNull();
    const others = screen.getByRole('region', { name: 'Not trusted' });
    expect(within(others).queryByText('ledger-core')).toBeNull();
    within(others).getByRole('button', { name: 'Look and trust' });
  });

  it('keeps the old state and offers a retry when the decision fails', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));
    const reportError = vi.fn(async (_params: ReportErrorParams) => undefined);
    useAppStore.setState({ reportError });
    cas.insertSettingIfAbsent.mockRejectedValueOnce(new Error('disk full'));
    open();

    fireEvent.click(await screen.findByRole('button', { name: 'Look and trust' }));
    fireEvent.click(screen.getByRole('button', { name: /^Trust / }));

    await waitFor(() => expect(reportError).toHaveBeenCalledTimes(1));
    screen.getByRole('button', { name: /^Trust / });
    expect(applied).toHaveLength(0);

    expect(await reportError.mock.calls[0]?.[0].retry?.()).toBe(true);
    expect(applied).toHaveLength(1);
  });

  it('keeps the rows and offers Retry when an inspection fails', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));
    open();
    await screen.findByText(/Its agent config is new or changed/);

    stubStoryInvoke({
      repo_trust_inspect: async () => {
        throw new Error('git is busy');
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Look and trust' }));
    fireEvent.click(screen.getByRole('button', { name: /^Trust / }));

    await screen.findByText("Couldn't check the repositories.");
    screen.getByText(/Its agent config is new or changed/);
    expect(screen.queryByText('No repository here ships agent settings.')).toBeNull();

    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'trusted' });
    stubStoryInvoke({
      repo_trust_inspect: async ({ path }: { path: string }) =>
        inspections.get(path) ?? {
          repoKey: path,
          state: 'none',
          files: [],
          digest: null,
          digestBeforeSkills: null,
          isOutside: false,
          isTextHeld: false,
          hasHeldSkills: false,
          hasHeldAgents: false,
        },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    await screen.findByText(/^Its agent config loads/, { selector: 'span' });
    expect(screen.queryByText("Couldn't check the repositories.")).toBeNull();
  });

  it('shows the first failure as an error, never as a list without config', async () => {
    stubStoryInvoke({
      repo_trust_inspect: async () => {
        throw new Error('git is busy');
      },
    });
    open();

    await screen.findByText("Couldn't check the repositories.");
    expect(screen.queryByText('No repository here ships agent settings.')).toBeNull();
  });

  it('never offers trust for code from outside', async () => {
    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'fork' });
    open();

    await screen.findByText(/Code from outside this repository never loads its agent config/);
    expect(screen.queryByRole('button', { name: /^Trust / })).toBeNull();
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

describe('the folders of open sessions', () => {
  const COPY_PATH = '/mock/worktrees/gb-7k2q9x';

  it('are listed by name with their own answer, when their content has none', async () => {
    inspections.set('/mock/ledger-core', { ...ask('ledger-core'), state: 'trusted' });
    const copy = {
      ...ask('ledger-core'),
      digest: 'digest-of-the-copy',
      files: ['.claude/skills/relay/SKILL.md'],
    };
    inspections.set(COPY_PATH, copy);
    cas.listMountPathOwnership.mockResolvedValue([aMountPath({ worktreePath: COPY_PATH })]);
    useAppStore.setState({ projects: [LEDGER] });
    render(<RepoTrustSection workspaceId={WORKSPACE} />);

    expect(await screen.findByText('ledger-core, gb-7k2q9x')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Look and trust' }));
    fireEvent.click(screen.getByRole('button', { name: 'Trust gb-7k2q9x' }));

    await waitFor(() =>
      expect(storedEntries()).toEqual([
        { repoKey: 'ledger-core', digest: 'digest-of-the-copy', isTrusted: true },
      ]),
    );
  });

  it('are left out when the project asks about the same content', async () => {
    inspections.set('/mock/ledger-core', ask('ledger-core'));
    inspections.set(COPY_PATH, ask('ledger-core'));
    cas.listMountPathOwnership.mockResolvedValue([aMountPath({ worktreePath: COPY_PATH })]);
    const projects = [LEDGER];
    const { result } = renderHook(() => useRepoTrustRows({ projects }));

    await waitFor(() => expect(result.current.isLoading).toBe(false));
    expect(result.current.rows.map((row) => row.path)).toEqual(['/mock/ledger-core']);
  });
});

describe('the trust rows of a workspace', () => {
  type Gate = {
    readonly path: string;
    readonly release: (inspection: RepoInspection) => void;
  };

  const gatedInspections = (): Array<Gate> => {
    const gates: Array<Gate> = [];
    stubStoryInvoke({
      repo_trust_inspect: ({ path }: { path: string }) =>
        new Promise<RepoInspection>((resolve) => {
          gates.push({ path, release: resolve });
        }),
    });
    return gates;
  };

  it('applies only the latest of two overlapping reloads', async () => {
    const gates = gatedInspections();
    const projects = [LEDGER];
    const { result } = renderHook(() => useRepoTrustRows({ projects }));
    await waitFor(() => expect(gates).toHaveLength(1));
    let second: Promise<void> = Promise.resolve();
    act(() => {
      second = result.current.reload();
    });
    await waitFor(() => expect(gates).toHaveLength(2));

    await act(async () => {
      gates[1]?.release({ ...ask('ledger-core'), state: 'trusted' });
      await second;
    });
    await act(async () => {
      gates[0]?.release(ask('ledger-core'));
    });

    expect(result.current.rows.map((row) => row.inspection.state)).toEqual(['trusted']);
  });

  it('drops the rows of the old workspace once the projects change', async () => {
    const gates = gatedInspections();
    const { result, rerender } = renderHook(
      ({ projects }: { readonly projects: ReadonlyArray<typeof LEDGER> }) =>
        useRepoTrustRows({ projects }),
      { initialProps: { projects: [LEDGER] } },
    );
    await waitFor(() => expect(gates).toHaveLength(1));

    rerender({ projects: [NOTIFY] });
    expect(result.current.isLoading).toBe(true);
    await waitFor(() => expect(gates).toHaveLength(2));
    await act(async () => {
      gates[0]?.release(ask('ledger-core'));
    });
    expect(result.current.rows).toEqual([]);

    await act(async () => {
      gates[1]?.release(ask('notify-relay'));
    });
    expect(result.current.rows.map((row) => row.project.name)).toEqual(['notify-relay']);
    expect(result.current.isLoading).toBe(false);
  });
});

describe('the note a turn shows', () => {
  it('speaks only when the repository config was held back', () => {
    expect(repoTrustNoteOf({ folder: 'x', inspection: ask('ledger-core') })).toContain(
      "didn't load",
    );
    expect(repoTrustNoteOf({ folder: 'x', inspection: { ...ask('x'), state: 'fork' } })).toContain(
      'outside',
    );
    expect(
      repoTrustNoteOf({ folder: 'x', inspection: { ...ask('x'), state: 'trusted' } }),
    ).toBeNull();
    expect(repoTrustNoteOf({ folder: 'x', inspection: null })).toBeNull();
  });
});
