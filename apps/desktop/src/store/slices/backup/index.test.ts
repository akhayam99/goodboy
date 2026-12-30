// @vitest-environment node
import { aWorkspace } from '@goodboy/types/testing';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { Workspace } from '@goodboy/types';
import type { AppStore } from '../../store';
import type { GetFn, SetFn } from '../../slice-types';
import { backupInitialState } from './state';
import type { ReportErrorParams } from '../notifications/reportError';

const h = vi.hoisted(() => ({
  chooseExportFile: vi.fn(async () => '/tmp/goodboy-setup.json'),
  chooseImportFile: vi.fn(async () => '/tmp/import.json'),
  configExportPreview: vi.fn(),
  configExportWrite: vi.fn(async () => undefined),
  configImportPreview: vi.fn(),
  configImportApply: vi.fn(),
  dialogOpen: vi.fn(async (): Promise<string | null> => null),
  listWorkspaces: vi.fn(async (): Promise<ReadonlyArray<Workspace>> => []),
  listProjectsForWorkspace: vi.fn(async () => []),
  reportError: vi.fn(async (_params: ReportErrorParams) => undefined),
  resolveNotifications: vi.fn(async (_keys: ReadonlyArray<string>) => undefined),
}));

const reportedOf = (): ReportErrorParams => {
  const params = h.reportError.mock.calls.at(-1)?.[0];
  if (params === undefined) {
    throw new Error('nothing was reported');
  }
  return params;
};

vi.mock('../../../features/settings/config-export', () => ({
  chooseExportFile: h.chooseExportFile,
  chooseImportFile: h.chooseImportFile,
  configExportPreview: h.configExportPreview,
  configExportWrite: h.configExportWrite,
  configImportPreview: h.configImportPreview,
  configImportApply: h.configImportApply,
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: h.dialogOpen }));
vi.mock('@goodboy/db', async () =>
  (await import('../../../test/dbMock')).createDbMock({
    listWorkspaces: h.listWorkspaces,
    listProjectsForWorkspace: h.listProjectsForWorkspace,
  }),
);
vi.mock('../../../shared/lib/db', () => ({ tauriDatabase: {} }));

import { loadBackupExportPreview, writeBackupExport } from './exportActions';
import {
  applyBackupImport,
  chooseBackupImportFile,
  chooseBackupImportProjectParent,
  setBackupImportWorkspaceTarget,
} from './importActions';
import { setBackupExportGroup } from './setBackupExportGroup';
import { setBackupFindingIncluded } from './setBackupFindingIncluded';
import { setBackupImportWildcardConsent } from './setBackupImportWildcardConsent';

const harness = () => {
  let state = {
    ...backupInitialState,
    disconnectedWorkspaces: [],
    loadPhaseTemplates: vi.fn(async () => undefined),
    rescanSkills: vi.fn(async () => undefined),
    loadBudgetRules: vi.fn(async () => undefined),
    loadSetting: vi.fn(async () => undefined),
    reportError: h.reportError,
    resolveNotifications: h.resolveNotifications,
  } as unknown as AppStore;
  const set: SetFn = (update) => {
    const patch = typeof update === 'function' ? update(state) : update;
    state = { ...state, ...patch };
  };
  const get: GetFn = () => state;
  set({ loadBackupExportPreview: loadBackupExportPreview(set, get) });
  return {
    get state() {
      return state;
    },
    set,
    get,
  };
};

const EMPTY_PREVIEW = {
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
  leftOutFindings: [],
};

beforeEach(() => {
  vi.clearAllMocks();
  h.configExportPreview.mockResolvedValue({
    ...EMPTY_PREVIEW,
    leftOutFindings: [
      {
        fingerprint: 'fp-1',
        subjectKind: 'script',
        subjectId: 'deploy',
        secretKind: 'github-token',
        last4: '3f9a',
      },
    ],
  });
  h.chooseExportFile.mockResolvedValue('/tmp/goodboy-setup.json');
  h.chooseImportFile.mockResolvedValue('/tmp/import.json');
  h.configImportPreview.mockResolvedValue({
    sha256: 'sha-harborline',
    allowRules: [],
    scripts: [],
    manifest: {
      schemaVersion: 3,
      exportedAt: '2026-09-26T00:00:00.000Z',
      workspaceCount: 1,
      projectCount: 1,
      workflowCount: 0,
    },
    workspaceMatches: [{ bundleId: 'w-1', name: 'Harborline', existingId: null, action: 'add' }],
    projectMatches: [],
    groupStats: [{ group: 'workspaces', adds: 1, updates: 0 }],
    keptHosts: [],
  });
  h.configImportApply.mockResolvedValue({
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
      unresolvedProjects: 0,
    },
  });
});

describe('backup export', () => {
  it('loads a preview and leaves every open finding out by default', async () => {
    const store = harness();

    await loadBackupExportPreview(store.set, store.get)();

    expect(store.state.backupExportPreview?.leftOutFindings).toHaveLength(1);
    expect(store.state.backupExportLeaveOut).toEqual(['fp-1']);
  });

  it('reloads the preview when a group toggles', () => {
    const store = harness();

    setBackupExportGroup(store)({ group: 'folderPaths', isOn: true });

    expect(store.state.backupExportGroups.folderPaths).toBe(true);
    expect(h.configExportPreview).toHaveBeenCalled();
  });

  it('includes a finding back in the export when its fingerprint is un-left-out', async () => {
    const store = harness();
    await loadBackupExportPreview(store.set, store.get)();

    setBackupFindingIncluded(store)({ fingerprint: 'fp-1', isIncluded: true });
    expect(store.state.backupExportLeaveOut).toEqual([]);

    setBackupFindingIncluded(store)({ fingerprint: 'fp-1', isIncluded: false });
    expect(store.state.backupExportLeaveOut).toEqual(['fp-1']);
  });

  it('writes the export with the current groups and left-out fingerprints', async () => {
    const store = harness();
    await loadBackupExportPreview(store.set, store.get)();

    const path = await writeBackupExport(store.set, store.get)();

    expect(path).toBe('/tmp/goodboy-setup.json');
    expect(h.configExportWrite).toHaveBeenCalledWith({
      path: '/tmp/goodboy-setup.json',
      groups: store.state.backupExportGroups,
      leaveOut: ['fp-1'],
    });
    expect(store.state.backupExportPhase).toBe('done');
  });
});

describe('backup import', () => {
  it('loads a preview after choosing a file', async () => {
    const store = harness();

    await chooseBackupImportFile(store.set, store.get)();

    expect(store.state.backupImportPath).toBe('/tmp/import.json');
    expect(store.state.backupImportPreview?.workspaceMatches).toHaveLength(1);
  });

  it('reloads the preview after picking a project parent folder', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    h.dialogOpen.mockResolvedValueOnce('/new/parent');

    await chooseBackupImportProjectParent(store.set, store.get)();

    expect(store.state.backupImportProjectParent).toBe('/new/parent');
    expect(h.configImportPreview).toHaveBeenCalledWith({
      path: '/tmp/import.json',
      projectParent: '/new/parent',
      workspaceTargets: { 'w-1': null },
    });
  });

  it('records a workspace merge choice', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();

    await setBackupImportWorkspaceTarget(
      store.set,
      store.get,
    )({ bundleId: 'w-1', targetId: 'existing' });

    expect(store.state.backupImportWorkspaceTargets).toEqual({ 'w-1': 'existing' });
  });

  const offerMerge = async () => {
    const preview = await h.configImportPreview();
    h.configImportPreview.mockResolvedValue({
      ...preview,
      workspaceMatches: [
        { bundleId: 'w-1', name: 'Harborline', existingId: 'here', action: 'merge' },
      ],
    });
    h.configImportPreview.mockClear();
  };

  it('merges by default when the page offers the merge as chosen', async () => {
    const store = harness();
    await offerMerge();
    await chooseBackupImportFile(store.set, store.get)();
    expect(store.state.backupImportWorkspaceTargets).toEqual({ 'w-1': 'here' });

    await applyBackupImport(store.set, store.get)();

    expect(h.configImportApply).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceTargets: { 'w-1': 'here' } }),
    );
  });

  it('starts on a new workspace when only the name is the same', async () => {
    const store = harness();
    const preview = await h.configImportPreview();
    h.configImportPreview.mockResolvedValue({
      ...preview,
      workspaceMatches: [
        {
          bundleId: 'w-1',
          name: 'Harborline',
          existingId: 'here',
          isNameOnly: true,
          action: 'add',
        },
      ],
    });
    await chooseBackupImportFile(store.set, store.get)();

    expect(store.state.backupImportWorkspaceTargets).toEqual({ 'w-1': null });
  });

  it('asks for a new workspace, and previews it, when the person picks Add', async () => {
    const store = harness();
    await offerMerge();
    await chooseBackupImportFile(store.set, store.get)();

    await setBackupImportWorkspaceTarget(store.set, store.get)({ bundleId: 'w-1', targetId: null });
    expect(h.configImportPreview).toHaveBeenLastCalledWith({
      path: '/tmp/import.json',
      projectParent: null,
      workspaceTargets: { 'w-1': null },
    });
    await applyBackupImport(store.set, store.get)();

    expect(h.configImportApply).toHaveBeenCalledWith(
      expect.objectContaining({ workspaceTargets: { 'w-1': null } }),
    );
  });

  it('drops the preview of an older choice that answers late', async () => {
    const store = harness();
    await offerMerge();
    await chooseBackupImportFile(store.set, store.get)();
    const preview = await h.configImportPreview();
    let answerFirst: (value: unknown) => void = () => undefined;
    h.configImportPreview.mockImplementationOnce(
      () => new Promise((resolve) => (answerFirst = resolve)),
    );
    const pick = setBackupImportWorkspaceTarget(store.set, store.get);
    const first = pick({ bundleId: 'w-1', targetId: null });
    await pick({ bundleId: 'w-1', targetId: 'here' });
    answerFirst({ ...preview, sha256: 'sha-late' });
    await first;

    expect(store.state.backupImportPreview?.sha256).toBe('sha-harborline');
    expect(store.state.backupImportWorkspaceTargets).toEqual({ 'w-1': 'here' });
  });

  it('applies the import and rehydrates workspaces and projects', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();

    await applyBackupImport(store.set, store.get)();

    expect(h.configImportApply).toHaveBeenCalledWith({
      path: '/tmp/import.json',
      workspaceTargets: { 'w-1': null },
      resolvedProjectPaths: {},
      expectedSha256: 'sha-harborline',
      hasWildcardConsent: false,
    });
    expect(store.state.backupImportResult?.ok).toBe(true);
    expect(store.state.backupImportPhase).toBe('done');
    expect(h.listWorkspaces).toHaveBeenCalled();
  });

  it('sends the folders it found, and only those', async () => {
    const store = harness();
    const preview = await h.configImportPreview();
    const missing = {
      name: 'folder',
      hasPath: false,
      resolvedPath: null,
      isHere: false,
      heldBy: null,
    };
    h.configImportPreview.mockResolvedValue({
      ...preview,
      projectMatches: [
        {
          ...missing,
          bundleProjectId: 'p-found',
          resolvedPath: '/mock/Code/payments-api',
          verdict: 'same_repository',
        },
        { ...missing, bundleProjectId: 'p-gone', verdict: 'not_found' },
        {
          bundleProjectId: 'p-here',
          name: 'ledger-core',
          hasPath: true,
          resolvedPath: '/mock/Code/ledger-core',
          verdict: 'same_repository',
        },
      ],
    });
    await chooseBackupImportFile(store.set, store.get)();

    await applyBackupImport(store.set, store.get)();

    expect(h.configImportApply).toHaveBeenCalledWith(
      expect.objectContaining({ resolvedProjectPaths: { 'p-found': '/mock/Code/payments-api' } }),
    );
  });

  it('takes a reconnected workspace out of the disconnected list', async () => {
    const store = harness();
    const back = aWorkspace({ name: 'Northwind' });
    const still = aWorkspace({ name: 'Cascadia' });
    store.set({ disconnectedWorkspaces: [back, still] });
    h.listWorkspaces.mockResolvedValueOnce([back]);
    await chooseBackupImportFile(store.set, store.get)();

    await applyBackupImport(store.set, store.get)();

    expect(store.state.disconnectedWorkspaces).toEqual([still]);
  });

  it('sends the wildcard consent only after the person gives it', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    setBackupImportWildcardConsent({ set: store.set })({ isAccepted: true });

    await applyBackupImport(store.set, store.get)();

    expect(h.configImportApply).toHaveBeenCalledWith(
      expect.objectContaining({ hasWildcardConsent: true }),
    );
  });

  it('drops the wildcard consent when a new preview loads', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    setBackupImportWildcardConsent({ set: store.set })({ isAccepted: true });
    h.dialogOpen.mockResolvedValueOnce('/new/parent');

    await chooseBackupImportProjectParent(store.set, store.get)();

    expect(store.state.hasBackupImportWildcardConsent).toBe(false);
  });

  it('keeps the preview and logs the error when the file changed after the preview', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    h.configImportApply.mockRejectedValueOnce({
      kind: 'file_changed',
      message: 'the backup file changed after the preview',
    });

    await applyBackupImport(store.set, store.get)();

    expect(store.state.backupImportPhase).toBe('idle');
    expect(reportedOf()).toMatchObject({ title: "Couldn't import the backup" });
    expect(store.state.backupImportResult).toBeNull();
    expect(store.state.backupImportPreview).not.toBeNull();
    expect(h.listWorkspaces).not.toHaveBeenCalled();
  });

  it('retries a changed file from a fresh preview, not with the old checksum', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    h.configImportApply.mockRejectedValueOnce({ kind: 'file_changed', message: 'changed' });
    await applyBackupImport(store.set, store.get)();
    h.configImportPreview.mockClear();

    expect(await reportedOf().retry?.()).toBe(true);

    expect(h.configImportPreview).toHaveBeenCalledTimes(1);
    expect(h.configImportApply).toHaveBeenCalledTimes(1);
  });

  it('retries a failed apply with the same file and choices', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    await setBackupImportWorkspaceTarget(
      store.set,
      store.get,
    )({ bundleId: 'w-1', targetId: 'existing' });
    h.configImportApply.mockRejectedValueOnce(new Error('database is locked'));
    await applyBackupImport(store.set, store.get)();
    expect(reportedOf().recovery).toEqual({ clause: 'check-state' });

    expect(await reportedOf().retry?.()).toBe(true);

    expect(h.configImportApply).toHaveBeenLastCalledWith(
      expect.objectContaining({ workspaceTargets: { 'w-1': 'existing' } }),
    );
    expect(store.state.backupImportPhase).toBe('done');
  });

  it('never imports another file from the Retry of a failed one, and drops that row on a new pick', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    await setBackupImportWorkspaceTarget(
      store.set,
      store.get,
    )({ bundleId: 'w-1', targetId: 'existing' });
    h.configImportApply.mockRejectedValueOnce(new Error('database is locked'));
    await applyBackupImport(store.set, store.get)();
    const retryOfFirst = reportedOf().retry;
    expect(reportedOf().coalesceKey).toBe('backup-import-failed');

    h.chooseImportFile.mockResolvedValueOnce('/tmp/northwind.json');
    await chooseBackupImportFile(store.set, store.get)();
    await setBackupImportWorkspaceTarget(
      store.set,
      store.get,
    )({ bundleId: 'w-1', targetId: 'other' });
    expect(h.resolveNotifications).toHaveBeenLastCalledWith(['backup-import-failed']);
    h.configImportApply.mockClear();

    expect(await retryOfFirst?.()).toBe(false);

    expect(h.configImportApply).not.toHaveBeenCalled();
    expect(store.state.backupImportPath).toBe('/tmp/northwind.json');
  });

  it('retries a failed import with its own choices, not the ones picked since', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    await setBackupImportWorkspaceTarget(
      store.set,
      store.get,
    )({ bundleId: 'w-1', targetId: 'existing' });
    setBackupImportWildcardConsent({ set: store.set })({ isAccepted: true });
    h.configImportApply.mockRejectedValueOnce(new Error('database is locked'));
    await applyBackupImport(store.set, store.get)();

    await setBackupImportWorkspaceTarget(
      store.set,
      store.get,
    )({ bundleId: 'w-1', targetId: 'other' });
    setBackupImportWildcardConsent({ set: store.set })({ isAccepted: false });
    expect(await reportedOf().retry?.()).toBe(true);

    expect(h.configImportApply).toHaveBeenLastCalledWith({
      path: '/tmp/import.json',
      workspaceTargets: { 'w-1': 'existing' },
      resolvedProjectPaths: {},
      expectedSha256: 'sha-harborline',
      hasWildcardConsent: true,
    });
  });

  it('never opens another file from the Retry of a failed preview', async () => {
    const store = harness();
    h.configImportPreview.mockRejectedValueOnce({ kind: 'io', message: 'the disk is busy' });
    await chooseBackupImportFile(store.set, store.get)();
    const retryOfFirst = reportedOf().retry;

    h.chooseImportFile.mockResolvedValueOnce('/tmp/northwind.json');
    await chooseBackupImportFile(store.set, store.get)();
    h.configImportPreview.mockClear();

    expect(await retryOfFirst?.()).toBe(false);
    expect(h.configImportPreview).not.toHaveBeenCalled();
  });

  it('says the backup file is gone when it moved, with no Retry', async () => {
    const store = harness();
    h.configImportPreview.mockRejectedValueOnce({
      kind: 'validation',
      message: 'No such file or directory (os error 2)',
    });

    await chooseBackupImportFile(store.set, store.get)();

    expect(reportedOf().title).toBe("Couldn't find the backup file");
    expect(reportedOf().retry).toBeUndefined();
    expect(store.state.backupImportPreview).toBeNull();
  });

  it('logs a refused import and keeps the preview to try again', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    h.configImportApply.mockResolvedValueOnce({
      ok: false,
      errors: [{ field: 'permissionRules[0].decision', message: 'wildcard allow needs consent' }],
      stats: {},
    });

    await applyBackupImport(store.set, store.get)();

    expect(reportedOf()).toMatchObject({
      title: "Couldn't import the backup",
      error: 'wildcard allow needs consent',
    });
    expect(store.state.backupImportResult).toBeNull();
    expect(store.state.backupImportPreview).not.toBeNull();
    expect(store.state.backupImportPhase).toBe('idle');
  });

  it('drops the saved notice of an export when an import starts', async () => {
    const store = harness();
    await writeBackupExport(store.set, store.get)();
    expect(store.state.backupExportedPath).toBe('/tmp/goodboy-setup.json');

    await chooseBackupImportFile(store.set, store.get)();

    expect(store.state.backupExportedPath).toBeNull();
  });

  it('retries from a fresh preview after the file changed', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    h.configImportApply.mockRejectedValueOnce({ kind: 'file_changed', message: 'changed' });
    await applyBackupImport(store.set, store.get)();
    h.configImportPreview.mockResolvedValueOnce({
      ...(await h.configImportPreview()),
      sha256: 'sha-second',
    });

    await chooseBackupImportFile(store.set, store.get)();
    await applyBackupImport(store.set, store.get)();

    expect(h.configImportApply).toHaveBeenLastCalledWith(
      expect.objectContaining({ expectedSha256: 'sha-second' }),
    );
    expect(store.state.backupImportPhase).toBe('done');
  });
});

describe('backup error text', () => {
  const rejection = { kind: 'io', message: 'the backup folder is read only' };

  it('shows the message of a structured export preview rejection', async () => {
    const store = harness();
    h.configExportPreview.mockRejectedValueOnce(rejection);

    await loadBackupExportPreview(store.set, store.get)();

    expect(store.state.backupExportPhase).toBe('error');
    expect(store.state.backupExportError).toBe('the backup folder is read only');
  });

  it('logs a failed export once, with a Retry that writes the same file', async () => {
    const store = harness();
    await loadBackupExportPreview(store.set, store.get)();
    h.configExportWrite.mockRejectedValueOnce(rejection);

    const path = await writeBackupExport(store.set, store.get)();

    expect(path).toBeNull();
    expect(store.state.backupExportError).toBeNull();
    expect(store.state.backupExportPhase).toBe('idle');
    expect(reportedOf()).toMatchObject({ title: "Couldn't export the backup", error: rejection });
    expect(await reportedOf().retry?.()).toBe(true);
    expect(h.chooseExportFile).toHaveBeenCalledTimes(1);
    expect(h.configExportWrite).toHaveBeenLastCalledWith(
      expect.objectContaining({ path: '/tmp/goodboy-setup.json' }),
    );
    expect(store.state.backupExportedPath).toBe('/tmp/goodboy-setup.json');
  });

  it('retries a failed export with the groups and findings of the failed request', async () => {
    const store = harness();
    await loadBackupExportPreview(store.set, store.get)();
    const groups = store.state.backupExportGroups;
    h.configExportWrite.mockRejectedValueOnce(rejection);
    await writeBackupExport(store.set, store.get)();

    setBackupFindingIncluded(store)({ fingerprint: 'fp-1', isIncluded: true });
    setBackupExportGroup(store)({ group: 'scripts', isOn: !groups.scripts });
    expect(await reportedOf().retry?.()).toBe(true);

    expect(h.configExportWrite).toHaveBeenLastCalledWith({
      path: '/tmp/goodboy-setup.json',
      groups,
      leaveOut: ['fp-1'],
    });
  });

  it('logs a structured import preview rejection with a Retry', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    h.dialogOpen.mockResolvedValueOnce('/new/parent');
    h.configImportPreview.mockRejectedValueOnce(rejection);

    await chooseBackupImportProjectParent(store.set, store.get)();

    expect(store.state.backupImportPhase).toBe('idle');
    expect(reportedOf()).toMatchObject({
      title: "Couldn't open the backup file",
      error: rejection,
    });
    expect(reportedOf().retry).toBeDefined();
  });

  it('logs a structured import apply rejection', async () => {
    const store = harness();
    await chooseBackupImportFile(store.set, store.get)();
    h.configImportApply.mockRejectedValueOnce(rejection);

    await applyBackupImport(store.set, store.get)();

    expect(store.state.backupImportPhase).toBe('idle');
    expect(reportedOf()).toMatchObject({ title: "Couldn't import the backup", error: rejection });
  });
});
