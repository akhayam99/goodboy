// @vitest-environment happy-dom

const dbSpies = vi.hoisted(() => ({
  getWorkspaceById: vi.fn(),
  getWorkspaceValue: vi.fn(),
  setWorkspacePermissionDefault: vi.fn(async () => undefined),
  upsertWorkspaceProfile: vi.fn(async () => undefined),
}));

vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../storyHarness')).tauriEventModuleMock(),
);
vi.mock('@goodboy/db', async () => (await import('../../storyHarness')).dbModuleMock(dbSpies));
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../storyHarness')).dbLibModuleMock(),
);

import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { brandId, type ClaudePermissionMode, type WorkspaceId } from '@goodboy/types';
import { aWorkspace } from '@goodboy/types/testing';
import { deferred } from '../../../features/integrations/testing/deferred';
import {
  STORE_IMPORT_TIMEOUT_MS,
  importStore,
  resetStoryStore,
  type StoryStore,
} from '../../storyHarness';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });

type ModeParams = {
  readonly id?: WorkspaceId;
  readonly mode: ClaudePermissionMode;
};

const rowOf = ({ id = HARBORLINE, mode }: ModeParams) =>
  aWorkspace({ id, name: 'Harborline', defaultPermissionMode: mode });

let useAppStore: StoryStore;

const modeOf = (id: WorkspaceId = HARBORLINE) =>
  useAppStore.getState().workspaces.find((workspace) => workspace.id === id)?.defaultPermissionMode;

const heldRead = () => {
  const answer = deferred<ReturnType<typeof rowOf>>();
  dbSpies.getWorkspaceById.mockReturnValueOnce(answer.promise);
  return answer;
};

beforeAll(async () => {
  useAppStore = await importStore();
}, STORE_IMPORT_TIMEOUT_MS);

beforeEach(async () => {
  await resetStoryStore();
  vi.clearAllMocks();
  useAppStore.setState({
    workspaces: [
      rowOf({ mode: 'bypassPermissions' }),
      rowOf({ id: NORTHWIND, mode: 'bypassPermissions' }),
    ],
  });
});

describe('the default mode another window saved', () => {
  it('keeps the newer read when the older one answers last', async () => {
    const older = heldRead();
    const newer = heldRead();
    const { loadWorkspacePermissionDefault } = useAppStore.getState();
    const first = loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });
    const second = loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });

    newer.resolve(rowOf({ mode: 'plan' }));
    await second;
    older.resolve(rowOf({ mode: 'bypassPermissions' }));
    await first;

    expect(modeOf()).toBe('plan');
  });

  it('keeps the newer read when the answers come in order', async () => {
    const older = heldRead();
    const newer = heldRead();
    const { loadWorkspacePermissionDefault } = useAppStore.getState();
    const first = loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });
    const second = loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });

    older.resolve(rowOf({ mode: 'bypassPermissions' }));
    await first;
    newer.resolve(rowOf({ mode: 'plan' }));
    await second;

    expect(modeOf()).toBe('plan');
  });

  it('reads two workspaces at once without dropping one', async () => {
    const harborline = heldRead();
    const northwind = heldRead();
    const { loadWorkspacePermissionDefault } = useAppStore.getState();
    const first = loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });
    const second = loadWorkspacePermissionDefault({ workspaceId: NORTHWIND });

    northwind.resolve(rowOf({ id: NORTHWIND, mode: 'default' }));
    harborline.resolve(rowOf({ mode: 'plan' }));
    await Promise.all([first, second]);

    expect(modeOf()).toBe('plan');
    expect(modeOf(NORTHWIND)).toBe('default');
  });
});

describe('the default mode saved in this window', () => {
  it('stays when a read that started before the save answers after it', async () => {
    const read = heldRead();
    const loading = useAppStore
      .getState()
      .loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });

    await useAppStore
      .getState()
      .setWorkspacePermissionDefault({ workspaceId: HARBORLINE, mode: 'plan' });
    read.resolve(rowOf({ mode: 'bypassPermissions' }));
    await loading;

    expect(modeOf()).toBe('plan');
  });

  it('wins over a read that answers while the save is under way', async () => {
    const write = deferred<undefined>();
    dbSpies.setWorkspacePermissionDefault.mockReturnValueOnce(write.promise);
    const read = heldRead();
    const loading = useAppStore
      .getState()
      .loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });
    const saving = useAppStore
      .getState()
      .setWorkspacePermissionDefault({ workspaceId: HARBORLINE, mode: 'plan' });

    read.resolve(rowOf({ mode: 'default' }));
    await loading;
    write.resolve(undefined);
    await saving;

    expect(modeOf()).toBe('plan');
  });

  it('still takes the read of another window when the save fails', async () => {
    dbSpies.setWorkspacePermissionDefault.mockRejectedValueOnce(new Error('database is locked'));
    const read = heldRead();
    const loading = useAppStore
      .getState()
      .loadWorkspacePermissionDefault({ workspaceId: HARBORLINE });

    await expect(
      useAppStore
        .getState()
        .setWorkspacePermissionDefault({ workspaceId: HARBORLINE, mode: 'default' }),
    ).rejects.toThrow('database is locked');
    read.resolve(rowOf({ mode: 'plan' }));
    await loading;

    expect(modeOf()).toBe('plan');
  });

  it('is not undone by a workspace profile that was being saved', async () => {
    const write = deferred<undefined>();
    dbSpies.upsertWorkspaceProfile.mockReturnValueOnce(write.promise);
    const profile = { roles: [], aboutWork: null, workingRules: null, explainMore: [] };
    const saving = useAppStore
      .getState()
      .updateWorkspaceProfile({ workspaceId: HARBORLINE, profile });

    await useAppStore
      .getState()
      .setWorkspacePermissionDefault({ workspaceId: HARBORLINE, mode: 'plan' });
    write.resolve(undefined);
    await saving;

    expect(modeOf()).toBe('plan');
  });
});

describe('the level another window saved', () => {
  it('keeps the newer read when the older one answers last', async () => {
    const older = deferred<string>();
    const newer = deferred<string>();
    dbSpies.getWorkspaceValue.mockReturnValueOnce(older.promise).mockReturnValueOnce(newer.promise);
    const { loadWorkspaceValue } = useAppStore.getState();
    const first = loadWorkspaceValue({ workspaceId: HARBORLINE, key: 'auto.level' });
    const second = loadWorkspaceValue({ workspaceId: HARBORLINE, key: 'auto.level' });

    newer.resolve('{"defaultLevel":1}');
    await second;
    older.resolve('{"defaultLevel":5}');
    await first;

    expect(useAppStore.getState().workspaceValues[HARBORLINE]?.['auto.level']).toBe(
      '{"defaultLevel":1}',
    );
  });
});
