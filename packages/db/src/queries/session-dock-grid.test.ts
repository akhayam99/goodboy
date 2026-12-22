import { brandId, type WorkspaceId } from '@goodboy/types';
import { describe, expect, it } from 'vitest';
import type { Database } from '../client';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import { AUTO_SEED_NOW, AUTO_SEED_SESSION, seedAutoSession } from '../test-helpers/auto-seeds';
import { getNewestWorkspaceDockGrid } from './session-dock-grid';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NORTHWIND = brandId<WorkspaceId>({ value: 'workspace-northwind' });
const TERMINAL = '{"version":3,"columns":[[{"kind":"terminal"}]]}';
const BROWSER = '{"version":3,"columns":[[{"kind":"browser"}]]}';

const seeded = async () => {
  const db = await makeMigratedTestDatabase();
  await seedAutoSession({ db });
  return db;
};

type RowParams = {
  readonly db: Database;
  readonly sessionId: string;
  readonly grid: string;
  readonly at: number;
};

const saveRow = async ({ db, sessionId, grid, at }: RowParams): Promise<void> => {
  await db.execute(
    'INSERT INTO session_dock_grids (id, session_id, grid, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [`grid-${sessionId}`, sessionId, grid, at, at],
  );
};

type SessionParams = {
  readonly db: Database;
  readonly workspaceId: string;
  readonly sessionId: string;
};

const addSession = async ({ db, workspaceId, sessionId }: SessionParams): Promise<void> => {
  await db.execute(
    'INSERT OR IGNORE INTO workspaces (id, name, slug, created_at, updated_at) VALUES (?, ?, ?, ?, ?)',
    [workspaceId, workspaceId, workspaceId, AUTO_SEED_NOW, AUTO_SEED_NOW],
  );
  await db.execute(
    'INSERT INTO sessions (id, workspace_id, goal, state_kind, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?)',
    [sessionId, workspaceId, 'ship notify-relay', 'idle', AUTO_SEED_NOW, AUTO_SEED_NOW],
  );
};

describe('the newest dock grid saved on a session of a workspace', () => {
  it('reads nothing for a workspace whose sessions never saved one', async () => {
    const db = await seeded();

    expect(await getNewestWorkspaceDockGrid({ db, workspaceId: HARBORLINE })).toBeNull();
  });

  it('reads the row saved last among the sessions of the workspace', async () => {
    const db = await seeded();
    await addSession({
      db,
      workspaceId: 'workspace-harborline',
      sessionId: 'session-payments-api',
    });
    await saveRow({ db, sessionId: AUTO_SEED_SESSION, grid: TERMINAL, at: AUTO_SEED_NOW });
    await saveRow({
      db,
      sessionId: 'session-payments-api',
      grid: BROWSER,
      at: AUTO_SEED_NOW + 5,
    });

    expect(await getNewestWorkspaceDockGrid({ db, workspaceId: HARBORLINE })).toEqual({
      grid: BROWSER,
      savedAt: AUTO_SEED_NOW + 5,
    });
  });

  it('never reads the row of a session of another workspace', async () => {
    const db = await seeded();
    await addSession({ db, workspaceId: 'workspace-northwind', sessionId: 'session-northwind' });
    await saveRow({ db, sessionId: 'session-northwind', grid: BROWSER, at: AUTO_SEED_NOW + 9 });
    await saveRow({ db, sessionId: AUTO_SEED_SESSION, grid: TERMINAL, at: AUTO_SEED_NOW });

    expect(await getNewestWorkspaceDockGrid({ db, workspaceId: HARBORLINE })).toEqual({
      grid: TERMINAL,
      savedAt: AUTO_SEED_NOW,
    });
    expect(await getNewestWorkspaceDockGrid({ db, workspaceId: NORTHWIND })).toEqual({
      grid: BROWSER,
      savedAt: AUTO_SEED_NOW + 9,
    });
  });
});
