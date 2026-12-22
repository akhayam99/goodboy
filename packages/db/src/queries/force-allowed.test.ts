import { beforeEach, describe, expect, it } from 'vitest';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import type { Database } from '../client';
import { AUTO_SEED_SESSION, seedAutoSession } from '../test-helpers/auto-seeds';
import { makeMigratedTestDatabase } from '../test-helpers/test-db';
import {
  forgetForceAllowedStatement,
  isForceAllowedIn,
  parseForceAllowed,
  readForceAllowed,
  rememberForceAllowed,
  type ForceAllowed,
} from './force-allowed';
import { getWorkspaceValue, setWorkspaceValue } from './entity-value';
import { archiveSession, purgeSessionForDelete } from './session';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const OTHER_SESSION = brandId<SessionId>({ value: 'session-northwind' });
const PROJECT = 'project-ledger-core';
const BRANCH = 'ak/ledger-export';

let db: Database;

beforeEach(async () => {
  db = await makeMigratedTestDatabase();
  await seedAutoSession({ db });
});

type EntryParams = {
  readonly sessionId?: string;
  readonly branch?: string;
  readonly allowedAt?: number;
};

const anEntry = ({
  sessionId = AUTO_SEED_SESSION,
  branch = BRANCH,
  allowedAt = 1,
}: EntryParams = {}): ForceAllowed => ({ sessionId, projectId: PROJECT, branch, allowedAt });

const remember = (entry: ForceAllowed, base: string | null = 'main') =>
  rememberForceAllowed({ db, workspaceId: WORKSPACE, entry, base });

const entries = () => readForceAllowed({ db, workspaceId: WORKSPACE });

describe('the remembered force push answers', () => {
  it('keeps one entry for a session, a project and a branch', async () => {
    await remember(anEntry({ allowedAt: 1 }));
    await remember(anEntry({ allowedAt: 2 }));

    expect(await entries()).toEqual([anEntry({ allowedAt: 2 })]);
  });

  it('answers for that session and that branch only', async () => {
    await remember(anEntry());
    const known = await entries();
    const ask = { entries: known, sessionId: AUTO_SEED_SESSION, projectId: PROJECT };

    expect(isForceAllowedIn({ ...ask, branch: BRANCH })).toBe(true);
    expect(isForceAllowedIn({ ...ask, branch: 'ak/notify-queue' })).toBe(false);
    expect(isForceAllowedIn({ ...ask, branch: BRANCH, sessionId: OTHER_SESSION })).toBe(false);
    expect(isForceAllowedIn({ ...ask, branch: BRANCH, projectId: 'project-notify-relay' })).toBe(
      false,
    );
  });

  it('never keeps the base branch of the mount or a default branch name', async () => {
    expect(await remember(anEntry({ branch: 'release' }), 'release')).toBe(false);
    expect(await remember(anEntry({ branch: 'main' }), null)).toBe(false);
    expect(await remember(anEntry({ branch: 'master' }), 'develop')).toBe(false);

    expect(await entries()).toEqual([]);
  });

  it('drops the oldest entry past 200', async () => {
    for (let index = 0; index < 201; index += 1) {
      await remember(anEntry({ branch: `ak/branch-${index}`, allowedAt: index }));
    }
    const known = await entries();

    expect(known).toHaveLength(200);
    expect(known[0]?.branch).toBe('ak/branch-1');
    expect(known.at(-1)?.branch).toBe('ak/branch-200');
  });

  it('reads a damaged value as nothing remembered', async () => {
    await setWorkspaceValue({ db, workspaceId: WORKSPACE, key: 'push.forceAllowed', value: '{' });

    expect(await entries()).toEqual([]);
    expect(parseForceAllowed({ raw: JSON.stringify([{ branch: 1 }, anEntry()]) })).toEqual([
      anEntry(),
    ]);
  });

  it('forgets one session and keeps the others', async () => {
    await remember(anEntry());
    await remember(anEntry({ sessionId: OTHER_SESSION }));
    const forget = forgetForceAllowedStatement({ sessionId: AUTO_SEED_SESSION });
    await db.execute(forget.sql, forget.params);

    expect(await entries()).toEqual([anEntry({ sessionId: OTHER_SESSION })]);
  });

  it('leaves a damaged value alone and still archives', async () => {
    await setWorkspaceValue({ db, workspaceId: WORKSPACE, key: 'push.forceAllowed', value: '{' });
    await archiveSession(db, AUTO_SEED_SESSION);

    expect(await getWorkspaceValue({ db, workspaceId: WORKSPACE, key: 'push.forceAllowed' })).toBe(
      '{',
    );
  });

  it('goes away with an archived session', async () => {
    await remember(anEntry());
    await archiveSession(db, AUTO_SEED_SESSION);

    expect(await entries()).toEqual([]);
  });

  it('goes away with a deleted session', async () => {
    await remember(anEntry());
    await purgeSessionForDelete({ db, id: AUTO_SEED_SESSION });

    expect(await entries()).toEqual([]);
    expect(await getWorkspaceValue({ db, workspaceId: WORKSPACE, key: 'push.forceAllowed' })).toBe(
      '[]',
    );
  });
});
