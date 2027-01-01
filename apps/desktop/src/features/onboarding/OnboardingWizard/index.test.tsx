// @vitest-environment happy-dom

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => null) }));
vi.mock('@tauri-apps/api/path', () => ({ homeDir: vi.fn(async () => '/mock') }));

import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { open as openDialog } from '@tauri-apps/plugin-dialog';
import { brandId, type CodeFolderSearch, type IsoDateTime, type ProviderId } from '@goodboy/types';
import { aProject, aSession, aWorkspace } from '@goodboy/types/testing';
import { insertSession, insertWorkspaceWithProjects, listWorkspaces } from '@goodboy/db';
import { ToastProvider } from '../../../shared/components/Toast';
import { tauriDatabase } from '../../../shared/lib/db';
import { IDLE_CONNECT, type ProviderConnectPhase } from '../../../store/slices/providers/types';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  openStorySqlite,
  resetStoryStore,
  storySqlite,
  stubStoryInvoke,
  type StoryStore,
} from '../../../store/storyHarness';
import { ReportedError } from '../../../store/slices/notifications/reportedError';
import { storedSessionDraftText } from '../../../store/slices/sessionDraft/storedSessionDraftText';
import { enterWizardStep, hydrateOnboardingFromDb } from '../onboardingSettings';
import { agentHandlers } from './testing/agentHandlers';
import { WIZARD_WINDOW_DECISION } from './wizardWindowDecision';
import { OnboardingWizard } from './index';

const HARBORLINE = '/mock/Code/harborline';
const ACME = '/mock/Code/acme-web';
const NOW = Date.now();
const HOUR = 3_600_000;

type RepositoryParams = {
  readonly path: string;
  readonly hoursAgo: number;
};

const repositoryAt = ({ path, hoursAgo }: RepositoryParams) => ({
  name: path.split('/').at(-1) ?? path,
  path,
  lastUsedAt: NOW - hoursAgo * HOUR,
});

const FOUND: CodeFolderSearch = {
  lookedIn: ['/mock/Code'],
  cut: null,
  folders: [
    {
      path: HARBORLINE,
      lastUsedAt: NOW - 2 * HOUR,
      repositories: [
        repositoryAt({ path: `${HARBORLINE}/payments-api`, hoursAgo: 2 }),
        repositoryAt({ path: `${HARBORLINE}/ledger-core`, hoursAgo: 5 }),
        repositoryAt({ path: `${HARBORLINE}/notify-relay`, hoursAgo: 9 }),
      ],
    },
    {
      path: ACME,
      lastUsedAt: NOW - 30 * HOUR,
      repositories: [repositoryAt({ path: ACME, hoursAgo: 30 })],
    },
  ],
};

const NOTHING: CodeFolderSearch = { lookedIn: [], cut: null, folders: [] };

type PathArgs = { readonly path?: string } | undefined;

type WorldParams = Parameters<typeof agentHandlers>[0] & {
  readonly search?: CodeFolderSearch;
  readonly more?: Readonly<Record<string, unknown>>;
};

const world = ({ search = FOUND, more = {}, ...agents }: WorldParams) =>
  stubStoryInvoke({
    ...agentHandlers(agents),
    find_code_folders: search,
    validate_git_repo: (args: PathArgs) => ({
      isRepo: true,
      rootPath: args?.path ?? null,
      resolvedPath: args?.path ?? null,
      defaultBranch: 'main',
      error: null,
      errorKind: null,
    }),
    folder_git_probe: (args: PathArgs) => ({
      path: args?.path ?? null,
      state: 'tracked',
      rootPath: args?.path ?? null,
      branch: 'main',
      commitCount: 12,
      remoteUrl: null,
      hasRemoteBranch: true,
    }),
    repo_identity: { rootCommits: [], remoteUrl: null },
    budget_rule_list: [],
    budget_alerts_list: [],
    workflow_list: [],
    step_def_list: [],
    ...more,
  });

const CLAUDE_ONLY = { signedIn: ['anthropic'], claudeVersion: '2.1.321' } as const;
const TWO_READY = {
  signedIn: ['anthropic', 'codex'],
  claudeVersion: '2.1.321',
  codexVersion: 'codex-cli 0.171.0',
} as const;

type AuthArgs = { readonly providerId: string };

const noStatus = ({ providerId }: AuthArgs) =>
  providerId === 'copilot'
    ? { state: 'connected', identity: null, verified: false, reason: { kind: 'no_status' } }
    : { state: 'disconnected', identity: null };

let store: StoryStore;

beforeAll(async () => {
  store = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  vi.spyOn(window.navigator, 'userAgent', 'get').mockReturnValue('Macintosh');
  await resetStoryStore();
  await openStorySqlite();
  WIZARD_WINDOW_DECISION.hasDecided = false;
  await hydrateOnboardingFromDb();
  store.setState({ hydrated: true });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const mount = async () => {
  render(
    <ToastProvider>
      <OnboardingWizard />
    </ToastProvider>,
  );
  await act(async () => undefined);
};

type PressParams = {
  readonly name: string | RegExp;
};

const press = async ({ name }: PressParams) =>
  fireEvent.click(await screen.findByRole('button', { name }));

const changeToAcme = async () => {
  await press({ name: 'Change the workspace' });
  fireEvent.click(await screen.findByRole('radio', { name: /Acme web/ }));
  await press({ name: /^Use Acme web/ });
  await screen.findByText('Acme web is your workspace');
};

const namesOf = () =>
  store
    .getState()
    .projects.map((project) => project.name)
    .sort();

describe('the first launch', () => {
  it('needs one press for the workspace when one agent is ready and the code is found', async () => {
    world(CLAUDE_ONLY);
    await mount();

    await screen.findByText('Claude is ready');
    screen.getByRole('radio', { name: /Harborline/, checked: true });
    await press({ name: /^Use Harborline/ });

    await screen.findByText('Harborline is your workspace');
    await screen.findByRole('radio', { name: /Explain how payments-api works/ });
    expect(namesOf()).toEqual(['ledger-core', 'notify-relay', 'payments-api']);
    const { currentWorkspaceId, workspaceOverrides } = store.getState();
    expect(currentWorkspaceId).not.toBeNull();
    expect(
      currentWorkspaceId === null
        ? null
        : workspaceOverrides[currentWorkspaceId]?.defaultProviderId,
    ).toBe('anthropic');
  });

  it('marks nobody when several agents are ready, sorted by name, and takes the one pressed', async () => {
    world(TWO_READY);
    await mount();

    await screen.findByText('Two agents are ready. Who works first?');
    expect(screen.queryByRole('radio')).toBeNull();
    const [first, second] = [
      screen.getByRole('button', { name: /^Claude/ }),
      screen.getByRole('button', { name: /^Codex/ }),
    ];
    expect(first.compareDocumentPosition(second)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    fireEvent.click(second);

    await screen.findByText('Codex is ready');
    screen.getByText(/Claude steps in when it reaches its limit/);
    await screen.findByText('Where do you want to work?');
  });

  it("says that Copilot can't tell who is signed in, instead of vouching for it", async () => {
    world({
      signedIn: [],
      copilotVersion: '1.0.105',
      more: {
        check_provider_auth: noStatus,
      },
    });
    await mount();

    await screen.findByText('Copilot is ready');
    screen.getByText(/^It can't say who is signed in/);
  });

  it('stays on the sign in of Copilot until it is done, and offers it again after', async () => {
    world({ signedIn: [] });
    await mount();
    await press({ name: /^Copilot/ });
    const setConnect = ({ phase }: { readonly phase: ProviderConnectPhase }) =>
      act(async () =>
        store.setState((state) => ({
          providerConnect: {
            ...state.providerConnect,
            copilot: { ...state.providerConnect.copilot, phase, step: 'login' },
          },
        })),
      );
    await setConnect({ phase: 'handoff' });
    world({ signedIn: [], copilotVersion: '1.0.105', more: { check_provider_auth: noStatus } });
    await act(async () => {
      window.dispatchEvent(new Event('focus'));
    });
    await waitFor(() =>
      expect(store.getState().providers.find(({ id }) => id === 'copilot')?.connection).toBe(
        'connected',
      ),
    );
    screen.getByText(/^Finish the sign in/);
    expect(screen.queryByText('Where do you want to work?')).toBeNull();

    await setConnect({ phase: 'cancelled' });
    screen.getByText('Set up Copilot');

    await press({ name: 'Use Copilot anyway' });
    await screen.findByText('Copilot is ready');
    await press({ name: 'Change the agent' });
    await press({ name: 'Add another' });
    await press({ name: /^Copilot/ });
    await screen.findByRole('button', { name: 'Sign in to Copilot' });
  });

  it('keeps Copilot when a second sign in is cancelled', async () => {
    world({ signedIn: [], copilotVersion: '1.0.105', more: { check_provider_auth: noStatus } });
    await mount();
    await screen.findByText('Copilot is ready');
    const setPhase = ({ phase }: { readonly phase: ProviderConnectPhase }) =>
      act(async () =>
        store.setState((state) => ({
          providerConnect: {
            ...state.providerConnect,
            copilot: { ...IDLE_CONNECT, phase, step: 'login', wasReady: true },
          },
        })),
      );
    await setPhase({ phase: 'handoff' });
    expect(screen.queryByText('Copilot is ready')).toBeNull();

    await setPhase({ phase: 'cancelled' });
    screen.getByText('Copilot is ready');
  });

  it('keeps the first workspace when it has a session, though opening empties the list', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    await screen.findByText('Harborline is your workspace');
    const first = store.getState().currentWorkspaceId;
    await insertSession(tauriDatabase, aSession({ workspaceId: first ?? undefined }));

    await press({ name: 'Change the workspace' });
    fireEvent.click(await screen.findByRole('radio', { name: /Acme web/ }));
    await press({ name: /^Use Acme web/ });

    await screen.findByText('Acme web is your workspace');
    const names = (await listWorkspaces({ db: tauriDatabase })).map(({ name }) => name).sort();
    expect(names).toEqual(['Acme web', 'Harborline']);
  });

  it('keeps the first workspace when its session is in the archive', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    await screen.findByText('Harborline is your workspace');
    const first = store.getState().currentWorkspaceId;
    await insertSession(
      tauriDatabase,
      aSession({
        workspaceId: first ?? undefined,
        archivedAt: brandId<IsoDateTime>({ value: new Date(NOW).toISOString() }),
      }),
    );
    await changeToAcme();

    const names = (await listWorkspaces({ db: tauriDatabase })).map(({ name }) => name).sort();
    expect(names).toEqual(['Acme web', 'Harborline']);
  });

  it('takes the task the person wrote to the new workspace', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Your task' }), {
      target: { value: 'Fix the rounding in the export' },
    });
    await changeToAcme();

    expect(await screen.findByRole('textbox', { name: 'Your task' })).toHaveProperty(
      'value',
      'Fix the rounding in the export',
    );
  });

  it('keeps the task already written in a workspace that is connected again', async () => {
    world(CLAUDE_ONLY);
    const old = aWorkspace({
      name: 'Cascadia',
      slug: 'cascadia',
      disconnectedAt: brandId<IsoDateTime>({ value: new Date(NOW).toISOString() }),
    });
    await insertWorkspaceWithProjects({
      db: tauriDatabase,
      workspace: old,
      projects: [aProject({ workspaceId: old.id, name: 'acme-web', kind: 'repo', rootPath: ACME })],
      settings: [],
      projectValues: [],
    });
    storedSessionDraftText.write({
      workspaceId: old.id,
      text: {
        workflowGoal: 'Move the ledger',
        heldGoal: '',
        agentPrompt: 'Read it',
        autoGoal: '',
        outsideTexts: [],
      },
    });
    await mount();
    await press({ name: /^Use Harborline/ });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Your task' }), {
      target: { value: 'Fix the rounding in the export' },
    });
    await press({ name: 'Change the workspace' });
    fireEvent.click(await screen.findByRole('radio', { name: /Acme web/ }));
    await press({ name: /^Use Acme web/ });
    await press({ name: 'Reconnect Cascadia' });
    await screen.findByText('Cascadia is your workspace');

    const box = await screen.findByRole('textbox', { name: 'Your task' });
    expect(box).toHaveProperty('value', 'Move the ledger');
    expect(storedSessionDraftText.read({ workspaceId: old.id })).toMatchObject({
      heldGoal: 'Fix the rounding in the export',
      agentPrompt: 'Read it',
    });
    await press({ name: 'Put your text back' });
    expect(box).toHaveProperty('value', 'Fix the rounding in the export');
  });

  it('leaves behind the explain task, which names the old folder, and keeps the text it set aside', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Your task' }), {
      target: { value: 'Fix the rounding in the export' },
    });
    fireEvent.click(screen.getByRole('radio', { name: /^Explain how/ }));
    await changeToAcme();

    expect(await screen.findByRole('textbox', { name: 'Your task' })).toHaveProperty(
      'value',
      'Fix the rounding in the export',
    );
    expect(screen.queryByRole('button', { name: 'Put your text back' })).toBeNull();
  });

  it('comes back to the workspace that has the folder, and works there', async () => {
    world(CLAUDE_ONLY);
    const empty = aWorkspace({ name: 'Cascadia', slug: 'cascadia' });
    const full = aWorkspace({ name: 'Northwind', slug: 'northwind' });
    const folder = aProject({ workspaceId: full.id, name: 'ledger-core', kind: 'repo' });
    for (const [workspace, projects] of [
      [empty, []],
      [full, [folder]],
    ] as const) {
      await insertWorkspaceWithProjects({
        db: tauriDatabase,
        workspace,
        projects,
        settings: [],
        projectValues: [],
      });
    }
    store.setState({
      workspaces: [empty, full],
      projects: [folder],
      currentWorkspaceId: empty.id,
    });
    await enterWizardStep({ step: 'agents' });
    await mount();

    await screen.findByText('Northwind is your workspace');
    await waitFor(() => expect(store.getState().currentWorkspaceId).toBe(full.id));
  });

  it('asks for the account when nothing is installed, and shows the official command', async () => {
    world({ signedIn: [] });
    await mount();

    await screen.findByText('Which of these accounts do you have?');
    await press({ name: /^Codex/ });

    await screen.findByText('Set up Codex');
    screen.getByText(
      'curl -fsSL https://chatgpt.com/codex/install.sh | CODEX_NON_INTERACTIVE=1 sh',
    );
    screen.getByRole('button', { name: 'Install Codex' });
    await press({ name: 'Choose another' });
    await screen.findByText('Which of these accounts do you have?');
  });

  it('leaves out the repository the person does not want', async () => {
    world(CLAUDE_ONLY);
    await mount();

    await press({ name: 'Skip some of its repositories' });
    await press({ name: 'Skip ledger-core' });
    screen.getByRole('button', { name: 'Take ledger-core' });
    await press({ name: /^Use Harborline/ });

    await screen.findByText('Harborline is your workspace');
    expect(namesOf()).toEqual(['notify-relay', 'payments-api']);
  });

  it('keeps the list and says why when the workspace is not made', async () => {
    world({
      ...CLAUDE_ONLY,
      more: {
        validate_git_repo: () => {
          throw new Error('the disk did not answer');
        },
      },
    });
    await mount();
    await press({ name: /^Use Harborline/ });

    expect((await screen.findByRole('alert')).textContent).toContain('the disk did not answer');
    screen.getByRole('button', { name: /^Retry/ });
    expect(store.getState().workspaces).toEqual([]);
  });

  it('changes the workspace without leaving the first one behind', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    await screen.findByText('Harborline is your workspace');

    await press({ name: 'Change the workspace' });
    fireEvent.click(await screen.findByRole('radio', { name: /Acme web/ }));
    await press({ name: /^Use Acme web/ });

    await screen.findByText('Acme web is your workspace');
    expect(store.getState().workspaces.map((workspace) => workspace.name)).toEqual(['Acme web']);
    const kept = await listWorkspaces({ db: storySqlite() });
    expect(kept.map((workspace) => workspace.name)).toEqual(['Acme web']);
  });

  it('takes the same folders again after a change of mind', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    await screen.findByText('Harborline is your workspace');

    await press({ name: 'Change the workspace' });
    await press({ name: 'Skip some of its repositories' });
    await press({ name: 'Skip notify-relay' });
    await press({ name: /^Use Harborline/ });

    await waitFor(() => expect(namesOf()).toEqual(['ledger-core', 'payments-api']));
    expect(store.getState().workspaces).toHaveLength(1);
  });

  it('offers three ways in when no repository is found', async () => {
    world({ ...CLAUDE_ONLY, search: NOTHING });
    await mount();

    await screen.findByText('Where is your code?');
    screen.getByRole('button', { name: /^Choose a folder/ });
    screen.getByRole('button', { name: /^Start a new one/ });
    await press({ name: /^Clone a repository/ });
    screen.getByRole('group', { name: 'Clone a repository' });
  });

  it('works with the code while an agent is slow to answer, after five seconds', async () => {
    vi.useFakeTimers({ shouldAdvanceTime: true });
    const missing = agentHandlers(CLAUDE_ONLY).refresh_codex_status;
    let answer: (value: typeof missing) => void = () => undefined;
    const late = new Promise<typeof missing>((resolve) => {
      answer = resolve;
    });
    world({ ...CLAUDE_ONLY, more: { refresh_codex_status: () => late } });
    await mount();
    await screen.findByText('Looking for agents on this Mac');
    await act(async () => vi.advanceTimersByTimeAsync(5_100));

    await screen.findByText('Claude is ready');
    await act(async () => answer(missing));
    vi.useRealTimers();
  });

  it('starts the explain task read only, and says so', async () => {
    world(CLAUDE_ONLY);
    const startSessionFromDraft = vi.fn(async () => aSession({}));
    store.setState({ startSessionFromDraft });
    await mount();
    await press({ name: /^Use Harborline/ });
    fireEvent.click(await screen.findByRole('radio', { name: /Explain how payments-api works/ }));

    await screen.findByText('Claude only reads. It changes nothing.');
    const box = screen.getByRole('textbox', { name: 'Your task' });
    expect(box).toHaveProperty('value', 'Explain how payments-api works. Change nothing.');
    fireEvent.change(box, { target: { value: 'Fix the rounding in the export' } });
    await screen.findByText('Claude works in its own branch. Nothing is pushed.');

    fireEvent.click(screen.getByRole('radio', { name: /Explain how payments-api works/ }));
    await press({ name: /^Start/ });
    await waitFor(() => expect(startSessionFromDraft).toHaveBeenCalledOnce());
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Goodboy setup' })).toBeNull());
  });

  it('shows only the tool while it connects, then gives the task back', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    fireEvent.change(await screen.findByRole('textbox', { name: 'Your task' }), {
      target: { value: 'Fix the rounding in the export' },
    });
    await press({ name: 'Connect Linear' });

    await screen.findByRole('region', { name: 'Connect Linear' });
    expect(screen.queryByRole('textbox', { name: 'Your task' })).toBeNull();
    await press({ name: 'Close Linear' });
    expect(screen.getByRole('textbox', { name: 'Your task' })).toHaveProperty(
      'value',
      'Fix the rounding in the export',
    );
  });

  it('keeps the page and the task when the start fails', async () => {
    world(CLAUDE_ONLY);
    store.setState({
      startSessionFromDraft: vi.fn(async () => {
        throw new Error('no space left for the branch');
      }),
    });
    await mount();
    await press({ name: /^Use Harborline/ });
    fireEvent.click(await screen.findByRole('radio', { name: /Explain how payments-api works/ }));
    await press({ name: /^Start/ });

    await screen.findByText(/no space left for the branch/);
    screen.getByRole('button', { name: /^Retry/ });
    screen.getByRole('dialog', { name: 'Goodboy setup' });
  });

  it('takes the marked row with Enter from the page itself', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await screen.findByRole('button', { name: /^Use Harborline/ });

    fireEvent.keyDown(screen.getByRole('dialog', { name: 'Goodboy setup' }), { key: 'Enter' });

    await screen.findByText('Harborline is your workspace');
  });

  it('moves with the arrows and uses the row with Enter', async () => {
    world(CLAUDE_ONLY);
    await mount();
    const first = await screen.findByRole('radio', { name: /Harborline/ });

    fireEvent.keyDown(first, { key: 'ArrowDown' });
    const second = screen.getByRole('radio', { name: /Acme web/, checked: true });
    fireEvent.keyDown(second, { key: 'Enter' });

    await screen.findByText('Acme web is your workspace');
  });

  it('comes back where it stopped after Set up later', async () => {
    world(CLAUDE_ONLY);
    await mount();
    await press({ name: /^Use Harborline/ });
    await screen.findByText('Harborline is your workspace');
    await press({ name: 'Set up later' });
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Goodboy setup' })).toBeNull());

    act(() => {
      window.dispatchEvent(new CustomEvent('goodboy:open-onboarding-wizard'));
    });
    await screen.findByText('What should get done first?');
    screen.getByText('Harborline is your workspace');
  });

  it('shows nothing in a second window', async () => {
    world(CLAUDE_ONLY);
    render(<OnboardingWizard isMainWindow={false} />);
    await act(async () => undefined);
    expect(screen.queryByRole('dialog', { name: 'Goodboy setup' })).toBeNull();
  });
});

const RESTORED = aWorkspace({ name: 'Northwind' });
const LEDGER = `${HARBORLINE}/ledger-core`;

type BackupParams = {
  readonly agents: Parameters<typeof agentHandlers>[0];
  readonly own: ProviderId;
};

const worldWithBackup = ({ agents, own }: BackupParams) => {
  vi.mocked(openDialog)
    .mockResolvedValueOnce('/mock/backup.json')
    .mockResolvedValueOnce(HARBORLINE);
  const matchOf = (id: string, resolvedPath: string | null) => ({
    bundleProjectId: id,
    name: id,
    hasPath: false,
    resolvedPath,
    verdict: resolvedPath === null ? 'not_found' : 'same_repository',
    isHere: false,
    heldBy: null,
  });
  world({
    ...agents,
    more: {
      get_workspace_overrides: ({ workspaceId }: { readonly workspaceId: string }) =>
        workspaceId === RESTORED.id ? { defaultProviderId: own } : null,
      config_import_preview: ({ projectParent }: { readonly projectParent: string | null }) => ({
        manifest: {
          schemaVersion: 3,
          exportedAt: '2026-12-01T00:00:00Z',
          workspaceCount: 1,
          projectCount: 2,
          workflowCount: 0,
        },
        sha256: 'sha-northwind',
        workspaceMatches: [
          {
            bundleId: RESTORED.id,
            name: RESTORED.name,
            existingId: null,
            isDisconnected: false,
            replacedNames: [],
            action: 'add',
          },
        ],
        projectMatches: [
          matchOf('ledger-core', projectParent === null ? null : LEDGER),
          matchOf('payments-api', null),
        ],
        groupStats: [],
        allowRules: [],
        scripts: [],
        keptHosts: [],
      }),
      config_import_apply: async ({
        resolvedProjectPaths,
      }: {
        readonly resolvedProjectPaths: Readonly<Record<string, string>>;
      }) => {
        const paths = Object.values(resolvedProjectPaths);
        await insertWorkspaceWithProjects({
          db: tauriDatabase,
          workspace: RESTORED,
          projects: paths.map((rootPath) =>
            aProject({ workspaceId: RESTORED.id, name: 'ledger-core', rootPath, kind: 'repo' }),
          ),
          settings: [],
          projectValues: [],
        });
        return {
          ok: true,
          errors: [],
          stats: {
            workspaces: 1,
            skills: 0,
            phaseTemplates: 0,
            permissionRules: 0,
            budgetRules: 0,
            scripts: 0,
            toolBindings: 0,
            unresolvedProjects: 2 - paths.length,
          },
          heldFolders: [],
        };
      },
    },
  });
};

describe('the first launch from a backup', () => {
  it('brings the found folder back, counts the other and names the agent of the workspace', async () => {
    worldWithBackup({ agents: TWO_READY, own: 'codex' });
    await mount();
    await press({ name: /^Claude/ });
    await press({ name: 'Open your backup' });
    await press({ name: 'Choose folder' });
    await screen.findByText(LEDGER);
    await press({ name: 'Import the backup' });

    await screen.findByText('Northwind is your workspace');
    screen.getByText("ledger-core. 1 folder of the backup isn't on this Mac.");
    await screen.findByText('Codex is ready');
    screen.getByText(/^Codex works in its own branch/);
  });

  it('stays as it is when opening the backup failed and the person was already told', async () => {
    world(CLAUDE_ONLY);
    const chooseBackup = vi.fn(async () => {
      throw new ReportedError('not loaded');
    });
    const unhandled = vi.fn();
    process.on('unhandledRejection', unhandled);
    await mount();
    store.setState({ chooseBackupImportFile: chooseBackup });

    await press({ name: 'Open your backup' });
    await act(async () => new Promise((settle) => setTimeout(settle, 0)));
    process.off('unhandledRejection', unhandled);

    expect(chooseBackup).toHaveBeenCalledTimes(1);
    expect(unhandled).not.toHaveBeenCalled();
    screen.getByRole('button', { name: 'Open your backup' });
  });

  it('puts the code in the restored workspace when no folder came back', async () => {
    worldWithBackup({ agents: CLAUDE_ONLY, own: 'anthropic' });
    await mount();
    await press({ name: 'Open your backup' });
    await press({ name: 'Import the backup' });

    await screen.findByText('Where is the code of Northwind?');
    screen.getByText("2 folders of the backup aren't on this Mac.");
    await press({ name: /^Use Harborline/ });

    await screen.findByText('Northwind is your workspace');
    expect(store.getState().workspaces.map(({ id }) => id)).toEqual([RESTORED.id]);
    expect(store.getState().projects.every(({ workspaceId }) => workspaceId === RESTORED.id)).toBe(
      true,
    );
  });
});
