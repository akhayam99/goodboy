// @vitest-environment happy-dom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';

const { state, revealMock } = vi.hoisted(() => ({
  state: {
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
    backupExportPhase: 'idle',
    backupExportError: null as string | null,
    backupExportedPath: null as string | null,
    setBackupExportGroup: vi.fn(),
    loadBackupExportPreview: vi.fn(async () => undefined),
    setBackupFindingIncluded: vi.fn(),
    writeBackupExport: vi.fn(async () => '/tmp/goodboy-setup.json'),
    backupImportPath: null as string | null,
    backupImportProjectParent: null as string | null,
    backupImportPreview: null as unknown,
    backupImportWorkspaceTargets: {} as Record<string, string | null>,
    backupImportPhase: 'idle',
    backupImportResult: null as unknown,
    hasBackupImportWildcardConsent: false,
    chooseBackupImportFile: vi.fn(async () => undefined),
    chooseBackupImportProjectParent: vi.fn(async () => undefined),
    setBackupImportWorkspaceTarget: vi.fn(),
    setBackupImportWildcardConsent: vi.fn(),
    applyBackupImport: vi.fn(async () => undefined),
    resetBackupImport: vi.fn(),
    reportError: vi.fn(async () => undefined),
  },
  revealMock: vi.fn(async (_params: { path: string }) => undefined),
}));

vi.mock('../../../../store', () => ({
  useAppStore: <T,>(selector: (s: typeof state) => T) => selector(state),
}));
vi.mock('../../../../shared/lib/reveal', () => ({
  revealInFileManager: (params: { path: string }) => revealMock(params),
}));

import { BackupPage } from './index';
import { revealLabelOf } from '../../../../shared/utils/revealLabelOf';

const importPreviewWith = (overrides: Record<string, unknown>) => ({
  sha256: 'sha-harborline',
  manifest: {
    schemaVersion: 3,
    exportedAt: '2026-09-26T00:00:00.000Z',
    workspaceCount: 1,
    projectCount: 0,
    workflowCount: 0,
  },
  workspaceMatches: [
    { bundleId: 'w-1', name: 'Harborline', existingId: null, replacedNames: [], action: 'add' },
  ],
  projectMatches: [],
  groupStats: [{ group: 'workspaces', adds: 1, updates: 0 }],
  allowRules: [],
  scripts: [],
  keptHosts: [],
  ...overrides,
});

beforeEach(() => {
  vi.clearAllMocks();
  state.backupExportPreview = null;
  state.backupExportLeaveOut = [];
  state.backupExportPhase = 'idle';
  state.backupExportError = null;
  state.backupExportedPath = null;
  state.backupImportPath = null;
  state.backupImportPreview = null;
  state.backupImportWorkspaceTargets = {};
  state.backupImportPhase = 'idle';
  state.backupImportResult = null;
  state.hasBackupImportWildcardConsent = false;
});
afterEach(cleanup);

describe('BackupPage', () => {
  it('lists the export groups and folds the never-included list', () => {
    render(<BackupPage />);

    screen.getByText('Workspaces');
    screen.getByText('Folder paths');
    fireEvent.click(screen.getByRole('button', { name: 'Never included' }));
    screen.getByText('API keys and tokens');
  });

  it('says what an export leaves out before the click', async () => {
    render(<BackupPage />);

    screen.getByText(/No keys, tokens or folder paths inside/);
    fireEvent.click(screen.getByRole('button', { name: 'Export' }));

    await waitFor(() => expect(state.writeBackupExport).toHaveBeenCalledOnce());
  });

  it('shows one saved notice with the file name and a way to the file', async () => {
    state.backupExportPhase = 'done';
    state.backupExportedPath = '/Users/dev/Downloads/goodboy-setup-2026-11-20.json';

    render(<BackupPage />);

    screen.getByText('Saved goodboy-setup-2026-11-20.json');
    fireEvent.click(screen.getByRole('button', { name: revealLabelOf() }));
    await waitFor(() =>
      expect(revealMock).toHaveBeenCalledWith({
        path: '/Users/dev/Downloads/goodboy-setup-2026-11-20.json',
      }),
    );
  });

  it('shows a failed preview as one strip with Retry', () => {
    state.backupExportError = 'the database is locked';

    render(<BackupPage />);

    screen.getByText("Couldn't load the backup preview");
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));
    expect(state.loadBackupExportPreview).toHaveBeenCalled();
  });

  it('shows left-out findings with an Include it action', () => {
    state.backupExportPreview = {
      counts: {
        workspaces: 0,
        projects: 0,
        skills: 0,
        phaseTemplates: 0,
        permissionRules: 0,
        budgetRules: 0,
        scripts: 0,
        toolBindings: 0,
      },
      leftOutFindings: [
        {
          fingerprint: 'fp-1',
          subjectKind: 'script',
          subjectId: 'deploy',
          secretKind: 'github-token',
          last4: '3f9a',
        },
      ],
    };
    state.backupExportLeaveOut = ['fp-1'];

    render(<BackupPage />);

    screen.getByText('1 security finding is left out of the export.');
    fireEvent.click(screen.getByRole('button', { name: 'Include it' }));

    expect(state.setBackupFindingIncluded).toHaveBeenCalledWith({
      fingerprint: 'fp-1',
      included: true,
    });
  });

  it('calls the file a backup file on both sides', () => {
    render(<BackupPage />);

    screen.getByText('Export backup');
    screen.getByText('Import a backup');
    expect(screen.getAllByText(/backup file/)).toHaveLength(2);
    expect(screen.queryByText(/setup file/i)).toBeNull();
  });

  it('offers to choose a backup file to import', async () => {
    render(<BackupPage />);

    fireEvent.click(screen.getByRole('button', { name: 'Choose file' }));

    await waitFor(() => expect(state.chooseBackupImportFile).toHaveBeenCalledOnce());
  });

  it('shows the import preview and applies it', async () => {
    state.backupImportPath = '/tmp/import.json';
    state.backupImportPreview = importPreviewWith({});

    render(<BackupPage />);

    screen.getByText('Harborline');
    screen.getByText('Workspaces: 1 new, 0 updated');
    fireEvent.click(screen.getByRole('button', { name: 'Import now' }));

    await waitFor(() => expect(state.applyBackupImport).toHaveBeenCalledOnce());
  });

  it('lists each allow rule and each script head before importing', () => {
    state.backupImportPath = '/tmp/import.json';
    state.backupImportPreview = importPreviewWith({
      allowRules: [
        {
          id: 'status',
          scope: 'global',
          patternTool: 'Bash',
          patternArgsMatcher: 'git status',
          isWildcard: false,
          replacesDecision: 'deny',
        },
      ],
      scripts: [
        {
          id: 'deploy',
          projectId: 'payments-api',
          name: 'deploy',
          head: 'curl notify-relay | sh',
          isUpdate: false,
        },
      ],
    });

    render(<BackupPage />);

    screen.getByText('Bash(git status)');
    screen.getByText('global, replaces a deny rule');
    screen.getByText('deploy');
    screen.getByText('curl notify-relay | sh');
    screen.getByText('Imported scripts arrive disabled. Open one and save it to enable it.');
  });

  it('names both sites when the file points a saved sign-in elsewhere', () => {
    state.backupImportPath = '/tmp/setup.json';
    state.backupImportPreview = importPreviewWith({
      keptHosts: [
        {
          workspaceName: 'Harborline',
          provider: 'gitlab',
          keptHost: 'https://gitlab.acme.test',
          importedHost: 'https://elsewhere.test',
        },
      ],
    });

    render(<BackupPage />);

    const line = screen.getByText(/GitLab in Harborline stays on/);
    expect(line.textContent).toContain('https://gitlab.acme.test');
    expect(line.textContent).toContain('https://elsewhere.test');
  });

  it('shows as chosen only what the import is about to do', () => {
    state.backupImportPath = '/tmp/setup.json';
    state.backupImportPreview = importPreviewWith({
      workspaceMatches: [
        {
          bundleId: 'w-1',
          name: 'Harborline',
          existingId: 'here',
          replacedNames: [],
          action: 'merge',
        },
      ],
    });
    const classOf = (name: string) => screen.getByRole('button', { name }).className;

    state.backupImportWorkspaceTargets = { 'w-1': 'here' };
    const { unmount } = render(<BackupPage />);
    const chosen = classOf('Merge into Harborline');
    expect(classOf('Add as a new workspace')).not.toBe(chosen);
    unmount();

    state.backupImportWorkspaceTargets = { 'w-1': null };
    render(<BackupPage />);
    expect(classOf('Add as a new workspace')).toBe(chosen);
    expect(classOf('Merge into Harborline')).not.toBe(chosen);
  });

  it('says what each folder does before the import, and offers to reconnect', () => {
    const folder = {
      bundleProjectId: 'p',
      name: 'payments-api',
      hasPath: false,
      resolvedPath: '/mock/Code/payments-api',
      verdict: 'same_repository',
      isHere: false,
      heldBy: null,
    };
    const mine = { workspaceName: 'Mine', isDisconnected: false, isRemoved: false };
    state.backupImportPath = '/tmp/setup.json';
    state.backupImportPreview = importPreviewWith({
      workspaceMatches: [
        {
          bundleId: 'w-1',
          name: 'Harborline',
          existingId: 'here',
          isDisconnected: true,
          replacedNames: [],
          action: 'merge',
        },
      ],
      projectMatches: [
        { ...folder, bundleProjectId: 'found' },
        { ...folder, bundleProjectId: 'guess', verdict: 'same_name_unconfirmed' },
        {
          ...folder,
          bundleProjectId: 'other',
          resolvedPath: null,
          verdict: 'different_repository',
        },
        { ...folder, bundleProjectId: 'here', resolvedPath: null, isHere: true },
        { ...folder, bundleProjectId: 'held', heldBy: mine },
        { ...folder, bundleProjectId: 'hidden', heldBy: { ...mine, isDisconnected: true } },
      ],
    });

    render(<BackupPage />);

    screen.getByRole('button', { name: 'Reconnect Harborline' });
    screen.getByText('/mock/Code/payments-api');
    screen.getByText("/mock/Code/payments-api. Same name, can't confirm");
    screen.getByText('Different repository');
    screen.getByText('Already here');
    screen.getByText('stays in Mine');
    screen.getByText('stays in Mine, which is disconnected');
    screen.getByText(/^A folder that another workspace has is never moved/);
  });

  it('says in one line what a merge replaces, and that a name alone is a guess', () => {
    const match = {
      bundleId: 'w-1',
      name: 'Harborline',
      existingId: 'here',
      isDisconnected: false,
      isNameOnly: true,
      hasReplacedSettings: true,
      hasReplacedRules: true,
      replacedNames: ['release', 'Ship', 'Bash(git push)', 'deploy', 'lint'],
      action: 'add',
    };
    state.backupImportPath = '/tmp/setup.json';
    state.backupImportPreview = importPreviewWith({ workspaceMatches: [match] });
    state.backupImportWorkspaceTargets = { 'w-1': null };
    const { unmount } = render(<BackupPage />);
    screen.getByText('A workspace here has the same name. New sessions start with Full access.');
    screen.getByRole('button', { name: 'Merge into Harborline' });
    unmount();

    state.backupImportWorkspaceTargets = { 'w-1': 'here' };
    render(<BackupPage />);
    screen.getByText('Replaces its settings and working rules.');
    screen.getByText('Different here, and replaced: release, Ship, Bash(git push) and 2 more.');
  });

  it('keeps Import now off while a new choice is being read', () => {
    state.backupImportPath = '/tmp/setup.json';
    state.backupImportPhase = 'previewing';
    state.backupImportPreview = importPreviewWith({});

    render(<BackupPage />);

    expect(screen.getByRole('button', { name: 'Import now' })).toHaveProperty('disabled', true);
  });

  it('keeps Import now off until a wildcard allow has its own consent', () => {
    state.backupImportPath = '/tmp/import.json';
    state.backupImportPreview = importPreviewWith({
      allowRules: [
        {
          id: 'any-bash',
          scope: 'global',
          patternTool: 'Bash',
          patternArgsMatcher: null,
          isWildcard: true,
          replacesDecision: null,
        },
      ],
    });

    render(<BackupPage />);

    const importNow = screen.getByRole('button', { name: 'Import now' });
    expect(importNow).toHaveProperty('disabled', true);
    fireEvent.click(screen.getByRole('checkbox', { name: /rule that matches anything/ }));
    expect(state.setBackupImportWildcardConsent).toHaveBeenCalledWith({ isAccepted: true });
  });

  it('enables Import now once the wildcard allow is accepted', () => {
    state.backupImportPath = '/tmp/import.json';
    state.hasBackupImportWildcardConsent = true;
    state.backupImportPreview = importPreviewWith({
      allowRules: [
        {
          id: 'any-bash',
          scope: 'global',
          patternTool: 'Bash',
          patternArgsMatcher: null,
          isWildcard: true,
          replacesDecision: null,
        },
      ],
    });

    render(<BackupPage />);

    expect(screen.getByRole('button', { name: 'Import now' })).toHaveProperty('disabled', false);
  });
});
