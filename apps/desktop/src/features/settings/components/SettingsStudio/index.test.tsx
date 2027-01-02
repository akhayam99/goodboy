// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';

const { scrollIntoViewMock, state, toastMock } = vi.hoisted(() => {
  const noMeetingsList = (): ReadonlyArray<unknown> | null => null;
  const noSeenVersion = (): string | null => null;
  const noMeetingsFacts = (): ReadonlyArray<unknown> => [];
  return {
    scrollIntoViewMock: vi.fn(),
    state: {
      bugReportDraft: { issueType: 'bug', title: '', description: '' },
      changelogSeenVersion: noSeenVersion(),
      changelogSeenHydrated: true,
      companionStatus: null,
      companionPhones: [],
      companionReadMisses: 0,
      refreshCompanionLink: vi.fn(async () => true),
      setCompanionPageOpen: vi.fn(),
      githubWorkspaceStatus: {
        'workspace-1': { available: false, mode: 'absent', scoped: false },
      } as Record<string, unknown>,
      refreshGithubConnection: vi.fn(async () => undefined),
      githubStatus: { available: true, mode: 'absent', scopes: [] } as unknown,
      refreshGithubStatus: vi.fn(async () => undefined),
      loadSetting: vi.fn(async () => null),
      saveSetting: vi.fn(async () => undefined),
      backupExportGroups: {
        workspaces: true,
        projects: true,
        folderPaths: false,
        profile: true,
        workflowsYours: true,
        workflowsOrchestrated: false,
        scripts: true,
        permissionRules: true,
        budgetRules: true,
        integrations: true,
        appPreferences: true,
      },
      backupExportPreview: null as unknown,
      backupExportLeaveOut: [] as ReadonlyArray<string>,
      backupExportPhase: 'idle' as string,
      backupExportError: null as string | null,
      backupExportedPath: null as string | null,
      setBackupExportGroup: vi.fn(),
      loadBackupExportPreview: vi.fn(async () => undefined),
      setBackupFindingIncluded: vi.fn(),
      writeBackupExport: vi.fn(async () => null),
      resetBackupExport: vi.fn(),
      backupImportPath: null as string | null,
      backupImportProjectParent: null as string | null,
      backupImportPreview: null as unknown,
      backupImportWorkspaceTargets: {} as Record<string, string>,
      backupImportPhase: 'idle' as string,
      backupImportError: null as string | null,
      backupImportResult: null as unknown,
      chooseBackupImportFile: vi.fn(async () => undefined),
      loadBackupImportPreview: vi.fn(async () => undefined),
      chooseBackupImportProjectParent: vi.fn(async () => undefined),
      setBackupImportWorkspaceTarget: vi.fn(),
      applyBackupImport: vi.fn(async () => undefined),
      resetBackupImport: vi.fn(),
      wipeLocalDatabase: vi.fn(async () => undefined),
      relaunchApp: vi.fn(async () => undefined),
      voiceLanguage: { choice: 'auto', detected: null, settled: null, spoken: [] },
      voiceWords: [],
      voiceWordsRead: 'ready',
      voiceReplyVoices: null,
      loadDetectedEditors: vi.fn(async () => undefined),
      detectedEditors: [] as ReadonlyArray<{ binary: string; label: string }>,
      loadDetectedBrowsers: vi.fn(async () => undefined),
      detectedBrowsers: [] as ReadonlyArray<{ id: string; label: string }>,
      loadDetectedTerminals: vi.fn(async () => undefined),
      detectedTerminals: [],
      workspaceIntegrations: {},
      integrationCredentials: [],
      integrationCredentialUsage: {},
      forgetIntegrationCredential: vi.fn(),
      connectLinear: vi.fn(),
      disconnectIntegration: vi.fn(),
      disconnectGithub: vi.fn(),
      storageStats: null,
      storageStatsLoading: false,
      reconcileOrphanWorktrees: vi.fn(async () => undefined),
      loadStorage: vi.fn(async () => undefined),
      storageOtherTools: { status: 'idle', tools: [] },
      loadOtherTools: vi.fn(async () => undefined),
      cancelOtherTools: vi.fn(async () => undefined),
      pruneArchivedTranscripts: vi.fn(async () => 0),
      storageFolders: [],
      storageArtifacts: [],
      storageDeletingArtifacts: {},
      storageRoots: [],
      terminalTabs: {},
      storageFocus: null,
      storageOutcome: null,
      storageRemovingPaths: {},
      storageMeasuringPath: null,
      focusStorage: vi.fn(),
      settings: {},
      meetingsList: noMeetingsList(),
      meetingsFacts: noMeetingsFacts(),
      loadMeetings: vi.fn(async () => undefined),
      scanStorageRepository: vi.fn(async () => undefined),
      updaterStatus: 'idle' as string,
      updateVersion: null,
      updateFailure: null,
      updateCheckedAt: null,
      changelogReleases: [],
      checkForUpdates: vi.fn(async () => undefined),
      providers: [] as ReadonlyArray<unknown>,
      cliRequirements: [] as ReadonlyArray<unknown>,
      agentTurnState: {},
      sessions: [] as ReadonlyArray<unknown>,
      sessionPhaseRuns: {},
      orchestratingWorkflowRuns: {},
      openSecurityFindings: {} as Record<string, ReadonlyArray<unknown>>,
      projects: [] as ReadonlyArray<unknown>,
      projectGitStatus: {} as Record<string, unknown>,
      workspaces: [] as ReadonlyArray<unknown>,
      workspaceOverrides: {} as Record<string, unknown>,
      lastSettingsFocus: null as unknown,
      rememberSettingsFocus: vi.fn(),
      navigate: vi.fn(),
      amendStudio: vi.fn(),
    },
    toastMock: vi.fn(),
  };
});

vi.mock('@tauri-apps/api/core', () => ({
  invoke: vi.fn(async () => ({ mode: 'absent', available: false, scoped: false })),
}));

vi.mock('../../../../store', () => ({
  EMPTY_ARRAY: [],
  useAppStore: Object.assign(<T,>(selector: (store: typeof state) => T) => selector(state), {
    getState: () => state,
    subscribe: () => () => undefined,
  }),
  useSessions: () => [],
  useWorkspaces: () => [],
  useCurrentWorkspace: () => null,
  useActionRun: () => null,
}));

vi.mock('../../../storage/components/CleanupSection', () => ({ CleanupSection: () => null }));

vi.mock('../../../../shared/components/Toast', () => ({
  useToast: () => ({ showToast: toastMock }),
}));

vi.mock('../../../onboarding/onboardingSettings', () => ({
  reopenWizard: vi.fn(),
}));

import { SettingsStudio } from './index';
import { APP_SECTIONS } from '../../pages/appSections';
import type { SettingsFocus, SettingsScopeChange } from '../../settingsFocus';
import { shortcutGlyphs, shortcutRangeGlyphs } from '../../../../shared/keyboard/registry';

beforeEach(() => {
  Object.defineProperty(Element.prototype, 'scrollIntoView', {
    configurable: true,
    value: scrollIntoViewMock,
  });
  scrollIntoViewMock.mockReset();
  state.loadSetting.mockClear();
  state.loadDetectedEditors.mockClear();
  state.wipeLocalDatabase.mockClear();
  state.relaunchApp.mockClear();
  state.navigate.mockClear();
  state.rememberSettingsFocus.mockClear();
  state.lastSettingsFocus = null;
  toastMock.mockReset();
});

afterEach(cleanup);

describe('SettingsStudio', () => {
  it.each([
    { section: 'models', tab: 'models', placed: null },
    { section: 'summarizer', tab: 'models', placed: null },
    { section: 'projects', tab: 'projects', placed: null },
    { section: 'track-with-git', tab: 'projects', placed: 'track-with-git' },
    { section: 'general', tab: 'rules', placed: 'initiative' },
    { section: 'workflows', tab: 'workflows', placed: null },
    { section: 'permissions', tab: 'rules', placed: 'initiative', row: 'permission-rules' },
    { section: 'security-findings', tab: 'rules', placed: 'initiative', row: 'secrets-in-scripts' },
    { section: 'branches', tab: 'rules', placed: 'branches' },
    { section: 'after-merge', tab: 'rules', placed: 'branches' },
    { section: 'review-replies', tab: 'rules', placed: 'review-replies' },
  ])(
    'hands the old workspace link $section to the Workspace page, $tab tab, and remembers nothing',
    ({ section, tab, placed, row }) => {
      render(
        <SettingsStudio
          onScopeChange={vi.fn()}
          focus={{ scope: 'workspace', section }}
          onClose={vi.fn()}
        />,
      );

      expect(state.navigate).toHaveBeenCalledWith({
        studio: {
          kind: 'workspace',
          tab,
          section: placed,
          ...(row !== undefined && { row }),
        },
        mode: 'replace',
      });
      expect(state.rememberSettingsFocus).not.toHaveBeenCalled();
      expect(screen.queryByRole('heading', { level: 1, name: 'Look and alerts' })).toBeNull();
    },
  );

  it('opens an old workspace link to the profile on About you, in Settings', () => {
    render(
      <SettingsStudio
        onScopeChange={vi.fn()}
        focus={{ scope: 'workspace', section: 'profile' }}
        onClose={vi.fn()}
      />,
    );

    expect(state.navigate).toHaveBeenCalledWith({
      studio: { kind: 'settings', focus: { scope: 'app', section: 'about-you' } },
      mode: 'replace',
    });
  });

  it('carries a searched row to the Workspace page so it can scroll to it', () => {
    render(
      <SettingsStudio
        onScopeChange={vi.fn()}
        focus={{ scope: 'workspace', section: 'general', row: 'stops-for-ok' }}
        onClose={vi.fn()}
      />,
    );

    expect(state.navigate).toHaveBeenCalledWith({
      studio: { kind: 'workspace', tab: 'rules', section: 'initiative', row: 'stops-for-ok' },
      mode: 'replace',
    });
  });

  it('draws only This Mac, with no workspace group and no Lead and workflows page', () => {
    render(<SettingsStudio onScopeChange={vi.fn()} focus={{ scope: 'app' }} onClose={vi.fn()} />);

    const rail = screen.getByRole('navigation', { name: 'Settings pages' });
    expect(within(rail).getAllByRole('list')).toHaveLength(1);
    expect(within(rail).queryByRole('button', { name: 'Lead and workflows' })).toBeNull();
    expect(within(rail).queryByText('Open a workspace to see its settings.')).toBeNull();
  });

  it('opens Look and alerts when the remembered page was the old Runs page', () => {
    state.lastSettingsFocus = { scope: 'workspace', section: 'general' };
    render(<SettingsStudio onScopeChange={vi.fn()} focus={{ scope: 'home' }} onClose={vi.fn()} />);

    expect(screen.getByRole('heading', { level: 1, name: 'Look and alerts' })).toBeDefined();
    expect(state.navigate).not.toHaveBeenCalled();
  });

  const renderApp = ({
    section,
    onScopeChange = vi.fn(),
  }: {
    readonly section?: string;
    readonly onScopeChange?: (params: SettingsScopeChange) => void;
  } = {}) =>
    render(
      <SettingsStudio
        onScopeChange={onScopeChange}
        focus={section === undefined ? { scope: 'app' } : { scope: 'app', section }}
        onClose={vi.fn()}
      />,
    );

  it('nests the app items under This Mac in the one navigation rail, iPhone left out', () => {
    renderApp();

    expect(screen.getAllByRole('navigation', { name: 'Settings pages' })).toHaveLength(1);
    const items = screen.getByRole('list', { name: 'This Mac settings' });
    expect(
      within(items)
        .getAllByRole('button')
        .map((button) => button.textContent),
    ).toEqual(
      APP_SECTIONS.filter((section) => section.id !== 'iphone').map((section) => section.label),
    );
    expect(APP_SECTIONS.map((section) => section.id)).toEqual([
      'about-you',
      'general',
      'devtools',
      'voice',
      'shortcuts',
      'storage',
      'backup',
      'iphone',
    ]);
    expect(
      within(items).getByRole('button', { name: 'Look and alerts' }).getAttribute('aria-current'),
    ).toBe('true');
    expect(screen.getByRole('heading', { name: 'Look and alerts' })).toBeDefined();
    expect(
      screen.getAllByRole('heading', { level: 2 }).map((heading) => heading.textContent),
    ).toEqual(['Look', 'When an agent needs you', 'When the app opens']);
    expect(screen.queryByText('Open with')).toBeNull();
    expect(screen.queryByRole('heading', { level: 2, name: 'Search' })).toBeNull();
  });

  it('opens a remembered Advanced link on Editor, terminal, git, with search gone to Storage', () => {
    renderApp({ section: 'advanced' });

    expect(screen.getByRole('heading', { level: 1, name: 'Editor, terminal, git' })).toBeDefined();
    const headings = screen
      .getAllByRole('heading', { level: 2 })
      .map((heading) => heading.textContent);
    expect(headings).toEqual(expect.arrayContaining(['Open with', 'Terminal in Goodboy', 'Git']));
    expect(headings).not.toContain('Search');
    expect(headings).not.toContain('Experiments');
    expect(screen.queryByRole('switch', { name: 'Work' })).toBeNull();
    expect(screen.queryByRole('switch', { name: 'Auto agent' })).toBeNull();
  });

  it('names the default editor before the detected list arrives', () => {
    renderApp({ section: 'devtools' });

    expect(screen.queryByText('code')).toBeNull();
    expect(screen.getAllByText('VS Code').length).toBeGreaterThan(0);
  });

  it('opens an old Updates link on Updates and backup, scrolled to its Updates band', () => {
    const onScopeChange = vi.fn();
    renderApp({ section: 'updates', onScopeChange });

    expect(screen.getByRole('heading', { level: 1, name: 'Updates and backup' }).textContent).toBe(
      'Updates and backup',
    );
    expect(document.querySelector('[data-slot="pane-meta"]')).toBeNull();
    expect(scrollIntoViewMock).toHaveBeenCalledWith({ block: 'start' });
    expect(onScopeChange).not.toHaveBeenCalled();
  });

  it('keeps iPhone reachable by its id with no phone paired', () => {
    renderApp({ section: 'iphone' });

    const items = screen.getByRole('list', { name: 'This Mac settings' });
    expect(within(items).getByRole('button', { name: 'iPhone' }).getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it.each([
    { section: 'security-findings', place: { section: 'initiative', row: 'secrets-in-scripts' } },
    { section: 'branches', place: { section: 'branches' } },
  ])('moves the old $section link to the Workspace page', ({ section, place }) => {
    renderApp({ section });

    expect(state.navigate).toHaveBeenCalledWith({
      studio: { kind: 'workspace', tab: 'rules', ...place },
      mode: 'replace',
    });
  });

  it('keeps one rail mounted across pages', () => {
    const { rerender } = renderApp();
    const rail = screen.getByRole('navigation', { name: /settings pages/i });

    rerender(
      <SettingsStudio
        onScopeChange={vi.fn()}
        focus={{ scope: 'app', section: 'storage' }}
        onClose={vi.fn()}
      />,
    );

    expect(screen.getByRole('navigation', { name: /settings pages/i })).toBe(rail);
    expect(within(rail).getByRole('button', { name: 'Storage' }).getAttribute('aria-current')).toBe(
      'true',
    );
  });

  it('shows tone on the rail only when something needs doing', () => {
    renderApp();
    const rail = screen.getByRole('navigation', { name: /settings pages/i });
    expect(within(rail).queryByRole('img')).toBeNull();
    cleanup();

    state.updaterStatus = 'available';
    try {
      renderApp();
      const flagged = screen.getByRole('navigation', { name: /settings pages/i });
      expect(within(flagged).getByRole('img', { name: 'Update available' })).toBeDefined();
    } finally {
      state.updaterStatus = 'idle';
    }
  });

  it('reports rail clicks as focus changes', () => {
    const onScopeChange = vi.fn();
    renderApp({ onScopeChange });

    fireEvent.click(screen.getByRole('button', { name: 'Storage' }));

    expect(onScopeChange.mock.calls).toEqual([[{ scope: 'app', section: 'storage' }]]);
    expect(screen.getByRole('heading', { name: 'Look and alerts' })).toBeDefined();
  });

  it('opens the shortcuts item with the whole list visible', () => {
    renderApp({ section: 'shortcuts' });

    expect(screen.getByRole('heading', { name: 'Keyboard shortcuts' })).toBeDefined();
    expect(screen.getAllByText('Search or run')).toHaveLength(1);
    expect(screen.getByText(shortcutGlyphs('session.spawned'))).toBeDefined();
    expect(screen.getAllByRole('button', { name: /^keyboard shortcuts$/i })).toHaveLength(1);
  });

  it('groups shortcuts by task and folds the workspace digits into one row', () => {
    renderApp({ section: 'shortcuts' });

    for (const group of [
      'Everywhere',
      'Go to a page',
      'Sessions',
      'Lists',
      'Terminal',
      'Windows',
    ]) {
      expect(screen.getByRole('heading', { name: group })).toBeDefined();
    }
    expect(screen.getByRole('heading', { name: 'Review' })).toBeDefined();
    expect(screen.getByText('Go to workspace 1 to 9')).toBeDefined();
    expect(
      screen.getByText(shortcutRangeGlyphs({ first: 'workspace.1', last: 'workspace.9' })),
    ).toBeDefined();
    expect(screen.queryByText('Workspace 2')).toBeNull();
  });

  it('marks only talking to Goodboy as experimental', () => {
    renderApp({ section: 'voice' });

    screen.getByRole('heading', { name: 'Fido and meetings' });
    screen.getByText('Experimental');
    cleanup();

    renderApp({ section: 'storage' });

    expect(screen.queryByText('Experimental')).toBeNull();
  });

  it('falls back to General for an unknown section', () => {
    renderApp({ section: 'integrations' });

    expect(screen.getByRole('heading', { name: 'Look and alerts' })).toBeDefined();
  });

  it('leaves GitHub to Integrations settings', () => {
    renderApp();

    expect(screen.queryByText('GitHub')).toBeNull();
    expect(screen.queryByText('Global fallback token used by every workspace.')).toBeNull();
  });

  it('deletes all data only after the row confirm and offers a restart', async () => {
    renderApp({ section: 'backup' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete all data' }));
    expect(state.wipeLocalDatabase).not.toHaveBeenCalled();

    const confirm = screen.getByRole('group', {
      name: 'Delete every workspace, session and rule?',
    });
    fireEvent.click(within(confirm).getByRole('button', { name: 'Delete' }));
    await waitFor(() => expect(state.wipeLocalDatabase).toHaveBeenCalledOnce());

    expect(await screen.findByText('Local data deleted.')).toBeDefined();
    fireEvent.click(screen.getByRole('button', { name: 'Restart now' }));
    expect(state.relaunchApp).toHaveBeenCalledOnce();
  });

  it('cancels the delete back to its trigger', () => {
    renderApp({ section: 'backup' });

    fireEvent.click(screen.getByRole('button', { name: 'Delete all data' }));
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(state.wipeLocalDatabase).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Delete all data' })).toBeDefined();
  });

  it('has no Help page, and the old Help anchor lands on General', () => {
    renderApp({ section: 'help' });

    const rail = screen.getByRole('navigation', { name: 'Settings pages' });
    expect(within(rail).queryByRole('button', { name: 'Help' })).toBeNull();
    expect(screen.getByRole('heading', { name: 'Look and alerts' })).toBeDefined();
  });

  const renderHome = (onScopeChange = vi.fn()) =>
    render(
      <SettingsStudio onScopeChange={onScopeChange} focus={{ scope: 'home' }} onClose={vi.fn()} />,
    );

  it('opens on General the first time and keeps the rail in view', () => {
    const onScopeChange = vi.fn();
    renderHome(onScopeChange);

    expect(screen.getByRole('heading', { name: 'Look and alerts' })).toBeDefined();
    expect(screen.getByRole('navigation', { name: 'Settings pages' })).toBeDefined();
    expect(onScopeChange).toHaveBeenCalledWith({ scope: 'app', section: 'general' });
  });

  it('opens on the last visited page', () => {
    state.lastSettingsFocus = { scope: 'app', section: 'backup' };
    try {
      const onScopeChange = vi.fn();
      renderHome(onScopeChange);

      expect(screen.getByRole('heading', { name: 'Updates and backup' })).toBeDefined();
      expect(onScopeChange).toHaveBeenCalledWith({ scope: 'app', section: 'backup' });
    } finally {
      state.lastSettingsFocus = null;
    }
  });

  it('opens on General when the last page was a workspace page', () => {
    state.lastSettingsFocus = { scope: 'workspace', section: 'projects' };
    try {
      renderHome();

      expect(screen.getByRole('heading', { name: 'Look and alerts' })).toBeDefined();
    } finally {
      state.lastSettingsFocus = null;
    }
  });

  it('opens General when the last visit moved to a workspace page', () => {
    state.lastSettingsFocus = { scope: 'app', section: 'security-findings' };
    try {
      const onScopeChange = vi.fn();
      renderHome(onScopeChange);

      expect(screen.getByRole('heading', { level: 1, name: 'Look and alerts' })).toBeDefined();
      expect(onScopeChange).toHaveBeenCalledWith({ scope: 'app', section: 'general' });
    } finally {
      state.lastSettingsFocus = null;
    }
  });

  it('reopens a saved Updates page on Updates and backup, without the scroll', () => {
    state.lastSettingsFocus = { scope: 'app', section: 'updates' };
    try {
      const onScopeChange = vi.fn();
      renderHome(onScopeChange);

      expect(
        screen.getByRole('heading', { level: 1, name: 'Updates and backup' }).textContent,
      ).toBe('Updates and backup');
      expect(onScopeChange).toHaveBeenCalledWith({ scope: 'app', section: 'backup' });
      expect(scrollIntoViewMock).not.toHaveBeenCalledWith({ block: 'start' });
    } finally {
      state.lastSettingsFocus = null;
    }
  });

  it('remembers the page it shows', () => {
    state.rememberSettingsFocus.mockClear();
    renderApp({ section: 'storage' });

    expect(state.rememberSettingsFocus).toHaveBeenCalledWith({ scope: 'app', section: 'storage' });
  });

  it('loads nothing heavy when it opens on General', () => {
    state.loadStorage.mockClear();
    state.scanStorageRepository.mockClear();
    renderHome();

    expect(state.loadStorage).not.toHaveBeenCalled();
    expect(state.scanStorageRepository).not.toHaveBeenCalled();
  });

  it('offers export and import under Backup', () => {
    renderApp({ section: 'backup' });

    expect(screen.getByRole('heading', { name: 'Updates and backup' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Save a file' })).toBeDefined();
    expect(screen.getByRole('button', { name: 'Choose a file' })).toBeDefined();
  });
});

describe('SettingsStudio, the page it draws', () => {
  const mountPage = () =>
    render(
      <SettingsStudio
        onScopeChange={vi.fn()}
        focus={{ scope: 'app' }}
        onClose={vi.fn()}
        railPlacement="page"
      />,
    );

  it('draws no trail, its own scopes rail and the page, with no search field', () => {
    mountPage();

    expect(screen.queryByRole('navigation', { name: 'Breadcrumb' })).toBeNull();
    expect(document.querySelector('[data-studio-rail="page"]')).not.toBeNull();
    const rail = screen.getByRole('complementary', { name: 'Settings pages' });
    within(rail).getByRole('button', { name: 'Hide settings pages' });
    expect(screen.queryByRole('searchbox')).toBeNull();
    within(rail).getByRole('button', { name: 'Look and alerts' });
    screen.getByRole('heading', { name: 'Look and alerts' });
    expect(screen.getAllByRole('navigation', { name: 'Settings pages' })).toHaveLength(1);
  });

  it('folds the scopes to a strip with Show, and Show opens them again', () => {
    mountPage();

    fireEvent.click(screen.getByRole('button', { name: 'Hide settings pages' }));
    expect(screen.queryByRole('complementary', { name: 'Settings pages' })).toBeNull();
    expect(localStorage.getItem('goodboy:studio-rail-folded:settings:v1')).toBe('1');
    screen.getByRole('heading', { name: 'Look and alerts' });
    expect(screen.queryByRole('button', { name: 'Search settings' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: /^Show settings pages/ }));

    screen.getByRole('complementary', { name: 'Settings pages' });
    expect(localStorage.getItem('goodboy:studio-rail-folded:settings:v1')).toBe('0');
  });

  it('keeps the chrome rail in the launcher', () => {
    render(<SettingsStudio onScopeChange={vi.fn()} focus={{ scope: 'app' }} onClose={vi.fn()} />);

    expect(document.querySelector('[data-studio-rail="chrome"]')).not.toBeNull();
    screen.getByRole('complementary', { name: 'Settings pages' });
    expect(screen.queryByRole('button', { name: /^Back to app/ })).toBeNull();
  });
});
