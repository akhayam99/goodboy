import { describe, expect, it, vi } from 'vitest';
import type { IsoDateTime, OverrideSettings, Workspace, WorkspaceId } from '@goodboy/types';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  deleteWorkspace,
  disconnectWorkspace,
  getWorkspaceById,
  insertWorkspace,
  listDisconnectedWorkspaces,
  listWorkspaces,
  reconnectWorkspace,
  setWorkspaceDetails,
  setWorkspacePermissionDefault,
  touchWorkspaceLastAccessed,
  upsertWorkspaceProfile,
} from './workspace';

const EMPTY_OVERRIDES: OverrideSettings = {
  defaultProviderId: null,
  defaultBranchPrefix: null,
  defaultVerbosity: null,
  providerBindings: null,
  taskModels: null,
  roleModels: null,
  parallelAgents: null,
  providerPool: null,
  attributionFooter: null,
  replyVoice: null,
  replyStyleNote: null,
  replyTemplateFixed: null,
  replyTemplateNoChange: null,
  resolveOnGithub: null,
  resolveCommitStyle: null,
  afterMerge: null,
  defaultBranchTemplate: null,
  workflowRules: null,
  modelWeights: null,
};

const at = ({ value }: { readonly value: string }): IsoDateTime =>
  new Date(value).toISOString() as IsoDateTime;

type MakeWorkspaceParams = {
  readonly id?: string;
  readonly overrides?: Partial<Workspace>;
};

const makeWorkspace = ({ id = 'workspace-1', overrides = {} }: MakeWorkspaceParams): Workspace => ({
  id: id as WorkspaceId,
  name: 'Demo Team',
  slug: id,
  overrides: EMPTY_OVERRIDES,
  defaultPermissionMode: 'bypassPermissions',
  createdAt: at({ value: '2026-08-22T10:00:00Z' }),
  updatedAt: at({ value: '2026-08-22T10:05:00Z' }),
  ...overrides,
});

const makeDb = async () => {
  const db = await makeMigratedTestDatabase();
  return db;
};

describe('workspace queries', () => {
  it('round-trips a container, its overrides, and its profile', async () => {
    const db = await makeDb();
    const workspace = makeWorkspace({
      overrides: {
        profile: {
          roles: ['Platform Engineer'],
          aboutWork: 'I build the platform tooling for this team.',
          workingRules: null,
          explainMore: [],
        },
        overrides: {
          ...EMPTY_OVERRIDES,
          defaultProviderId: 'codex',
          defaultBranchPrefix: 'ak/',
          providerPool: [
            { id: 'codex', state: 'on' },
            { id: 'anthropic', state: 'backup' },
          ],
        },
      },
    });

    await insertWorkspace({ db, workspace });

    expect(await getWorkspaceById({ db, id: workspace.id })).toEqual({
      ...workspace,
      lastAccessedAt: workspace.updatedAt,
    });
  });

  it('lists only the active containers', async () => {
    const db = await makeDb();
    const active = makeWorkspace({ id: 'active' });
    const disconnected = makeWorkspace({
      id: 'disconnected',
      overrides: { disconnectedAt: at({ value: '2026-08-22T11:00:00Z' }) },
    });
    await insertWorkspace({ db, workspace: active });
    await insertWorkspace({ db, workspace: disconnected });

    expect((await listWorkspaces({ db })).map((workspace) => workspace.id)).toEqual([active.id]);
    expect((await listDisconnectedWorkspaces({ db })).map((workspace) => workspace.id)).toEqual([
      disconnected.id,
    ]);
  });

  it('saves what a workspace is and who it is for, and reads them back', async () => {
    const db = await makeDb();
    const workspace = makeWorkspace({});
    await insertWorkspace({ db, workspace });
    expect((await getWorkspaceById({ db, id: workspace.id }))?.audience).toBeUndefined();

    await setWorkspaceDetails({
      db,
      id: workspace.id,
      name: 'Harborline',
      description: 'Payments platform: ledger, public API and merchant notices',
      audience: 'client',
    });

    const stored = await getWorkspaceById({ db, id: workspace.id });
    expect(stored?.description).toBe('Payments platform: ledger, public API and merchant notices');
    expect(stored?.audience).toBe('client');
  });

  it('updates container identity and presence timestamps', async () => {
    vi.useFakeTimers();
    const db = await makeDb();
    const workspace = makeWorkspace({});
    await insertWorkspace({ db, workspace });

    vi.setSystemTime(new Date('2026-08-22T12:00:00Z'));
    await setWorkspaceDetails({
      db,
      id: workspace.id,
      name: 'Goodboy',
      description: null,
      audience: null,
    });
    await touchWorkspaceLastAccessed({ db, id: workspace.id });
    await disconnectWorkspace({
      db,
      id: workspace.id,
      at: at({ value: '2026-08-22T12:10:00Z' }),
    });
    await reconnectWorkspace({
      db,
      id: workspace.id,
      at: at({ value: '2026-08-22T12:20:00Z' }),
    });

    const stored = await getWorkspaceById({ db, id: workspace.id });
    expect(stored?.name).toBe('Goodboy');
    expect(stored?.disconnectedAt).toBeUndefined();
    expect(stored?.lastAccessedAt).toBe(at({ value: '2026-08-22T12:20:00Z' }));
    vi.useRealTimers();
  });

  it('lowers the permission default for new sessions and keeps it', async () => {
    const db = await makeDb();
    const workspace = makeWorkspace({});
    await insertWorkspace({ db, workspace });

    await setWorkspacePermissionDefault({ db, id: workspace.id, mode: 'plan' });

    expect((await getWorkspaceById({ db, id: workspace.id }))?.defaultPermissionMode).toBe('plan');
  });

  it('stores Ask first for a workspace written without a permission default', async () => {
    const db = await makeDb();
    const { defaultPermissionMode: _omitted, ...rest } = makeWorkspace({});
    await insertWorkspace({ db, workspace: rest });

    expect((await getWorkspaceById({ db, id: rest.id }))?.defaultPermissionMode).toBe('default');
  });

  it('keeps the schema default for a workspace row that names no permission default', async () => {
    const db = await makeDb();
    const { id } = makeWorkspace({ id: 'workspace-cascadia' });
    await db.execute(
      'INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, 1, 1)',
      [id, 'Cascadia', 'cascadia'],
    );

    expect((await getWorkspaceById({ db, id }))?.defaultPermissionMode).toBe('bypassPermissions');
  });

  it('upserts a profile independently', async () => {
    const db = await makeDb();
    const workspace = makeWorkspace({});
    await insertWorkspace({ db, workspace });
    const profile = {
      roles: ['Tech Lead', 'Backend Engineer'],
      aboutWork: 'Leads the payments platform team.',
      workingRules: 'Ask before touching migrations.',
      explainMore: ['Rust'],
    };
    await upsertWorkspaceProfile({ db, workspaceId: workspace.id, profile });

    expect((await getWorkspaceById({ db, id: workspace.id }))?.profile).toEqual(profile);

    const cleared = { roles: [], aboutWork: null, workingRules: null, explainMore: [] };
    await upsertWorkspaceProfile({ db, workspaceId: workspace.id, profile: cleared });
    expect((await getWorkspaceById({ db, id: workspace.id }))?.profile).toEqual(cleared);
  });

  it('reads unreadable role lists as empty', async () => {
    const db = await makeDb();
    const workspace = makeWorkspace({});
    await insertWorkspace({ db, workspace });
    await db.execute(
      `INSERT INTO workspace_profiles (workspace_id, roles_json, explain_more_json, updated_at)
       VALUES (?, 'not json', '{"a":1}', 1)`,
      [workspace.id],
    );

    expect((await getWorkspaceById({ db, id: workspace.id }))?.profile).toEqual({
      roles: [],
      aboutWork: null,
      workingRules: null,
      explainMore: [],
    });
  });

  it('hard-deletes a container', async () => {
    const db = await makeDb();
    const workspace = makeWorkspace({});
    await insertWorkspace({ db, workspace });
    await deleteWorkspace({ db, id: workspace.id });
    expect(await getWorkspaceById({ db, id: workspace.id })).toBeNull();
  });
});
