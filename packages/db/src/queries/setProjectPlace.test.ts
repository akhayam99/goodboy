import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type ProjectId } from '@goodboy/types';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { setProjectPlace } from './project-place';

const HARBORLINE = brandId<ProjectId>({ value: 'project-harborline' });
const ROOT = '/work/harborline';

let db: Database;

type PlaceRow = {
  readonly kind: string;
  readonly root_path: string;
  readonly remote_url: string | null;
  readonly git: string | null;
  readonly purpose: string | null;
};

const placeOf = async (): Promise<PlaceRow | undefined> =>
  (
    await db.select<PlaceRow>(
      `SELECT kind, root_path, remote_url,
         (SELECT value FROM project_values WHERE project_id = projects.id AND key = 'folder.git') AS git,
         (SELECT value FROM project_values WHERE project_id = projects.id AND key = 'folder.purpose') AS purpose
       FROM projects WHERE id = ?`,
      [HARBORLINE],
    )
  )[0];

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  await db.execute(
    "INSERT INTO workspaces (id, name, slug, created_at, updated_at) VALUES ('w1', 'Acme', 'acme', 1, 1)",
  );
  await db.execute(
    `INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at)
     VALUES (?, 'w1', 'harborline', ?, 'folder', 1, 1)`,
    [HARBORLINE, ROOT],
  );
});

describe('setProjectPlace', () => {
  it('kind and folder.git move together', async () => {
    await setProjectPlace({
      db,
      projectId: HARBORLINE,
      kind: 'folder',
      rootPath: ROOT,
      gitChoice: 'in-place',
      purpose: 'code',
    });
    expect(await placeOf()).toMatchObject({ kind: 'folder', git: 'in-place', purpose: 'code' });

    await setProjectPlace({
      db,
      projectId: HARBORLINE,
      kind: 'repo',
      rootPath: '/work/harborline-root',
      gitChoice: null,
      remoteUrl: 'https://example.com/acme/harborline.git',
    });
    expect(await placeOf()).toEqual({
      kind: 'repo',
      root_path: '/work/harborline-root',
      remote_url: 'https://example.com/acme/harborline.git',
      git: null,
      purpose: 'code',
    });
  });

  it('writes nothing when one part of it fails', async () => {
    await db.exec(
      "CREATE TRIGGER no_values BEFORE INSERT ON project_values BEGIN SELECT RAISE(ABORT, 'disk full'); END",
    );

    await expect(
      setProjectPlace({
        db,
        projectId: HARBORLINE,
        kind: 'repo',
        rootPath: ROOT,
        gitChoice: 'in-place',
      }),
    ).rejects.toThrow('disk full');

    expect(await placeOf()).toMatchObject({ kind: 'folder', git: null });
  });

  it('is refused with a mount row only when the caller asks for it', async () => {
    await db.execute(
      "INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES ('s1', 'w1', 'Boats', 'idle', 1, 1)",
    );
    await db.execute(
      `INSERT INTO session_worktrees (id, session_id, project_id, mount_name, worktree_path, branch, created_at, updated_at)
       VALUES ('m1', 's1', ?, 'harborline', '/wt/harborline', 'ak/boats', 1, 1)`,
      [HARBORLINE],
    );
    const place = {
      db,
      projectId: HARBORLINE,
      kind: 'repo',
      rootPath: ROOT,
      gitChoice: null,
    } as const;

    expect(await setProjectPlace({ ...place, isRefusedWhenMounted: true })).toBe('mounted');
    expect(await placeOf()).toMatchObject({ kind: 'folder' });
    expect(await setProjectPlace(place)).toBe('written');
  });

  it('writes nothing once the project is no longer where the caller read it', async () => {
    const place = {
      db,
      projectId: HARBORLINE,
      kind: 'repo',
      rootPath: ROOT,
      gitChoice: 'in-place',
    } as const;

    expect(
      await setProjectPlace({ ...place, expected: { kind: 'folder', rootPath: '/work/before' } }),
    ).toBe('moved');
    expect(await setProjectPlace({ ...place, expected: { kind: 'repo', rootPath: ROOT } })).toBe(
      'moved',
    );
    expect(await placeOf()).toMatchObject({ kind: 'folder', root_path: ROOT, git: null });
    expect(await setProjectPlace({ ...place, expected: { kind: 'folder', rootPath: ROOT } })).toBe(
      'written',
    );
  });

  it('drops the setting in the same write and refuses a project that is gone', async () => {
    await db.execute(
      "INSERT INTO settings (key, value, updated_at) VALUES ('bootstrap.phase.x', '{}', 1)",
    );

    await setProjectPlace({
      db,
      projectId: HARBORLINE,
      kind: 'folder',
      rootPath: ROOT,
      gitChoice: 'in-place',
      droppedSettingKey: 'bootstrap.phase.x',
    });

    expect(await db.select('SELECT key FROM settings WHERE key LIKE ?', ['bootstrap.%'])).toEqual(
      [],
    );
    await expect(
      setProjectPlace({
        db,
        projectId: brandId<ProjectId>({ value: 'project-gone' }),
        kind: 'repo',
        rootPath: ROOT,
        gitChoice: null,
      }),
    ).rejects.toThrow('no longer in a workspace');
  });
});
