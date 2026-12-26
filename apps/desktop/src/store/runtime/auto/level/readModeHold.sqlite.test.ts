import { describe, expect, it } from 'vitest';
import { resolveModeFor } from '@goodboy/core/permissions';
import {
  getSessionById,
  setWorkspacePermissionDefault,
  updateSessionPermissionMode,
  type Database,
} from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import {
  PROVIDER_IDS,
  brandId,
  type ClaudePermissionMode,
  type IsoDateTime,
  type WorkspaceId,
} from '@goodboy/types';
import { WORLD_TREE, makeAutoWorld } from '../testing/autoWorld';
import { readAutoLevel } from './readAutoLevel';
import { readLeadPermissions } from './readLeadPermissions';
import { readPublishPermissions } from './readPublishPermissions';
import { readSessionReach } from './readSessionReach';
import { readSessionToolMode } from './readSessionToolMode';
import { writeAutoLevel } from './writeAutoLevel';

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const NOW = brandId<IsoDateTime>({ value: '2026-12-25T09:00:00.000Z' });
const target = { sessionId: AUTO_SEED_SESSION };

type ChosenParams = {
  readonly db: Database;
  readonly workspace?: ClaudePermissionMode;
  readonly session?: ClaudePermissionMode;
};

const choose = async ({ db, workspace, session }: ChosenParams): Promise<void> => {
  if (workspace !== undefined) {
    await setWorkspacePermissionDefault({ db, id: HARBORLINE, mode: workspace });
  }
  if (session !== undefined) {
    await updateSessionPermissionMode(db, AUTO_SEED_SESSION, session, NOW);
  }
};

type ModeParams = {
  readonly db: Database;
};

const toolModeOf = async ({ db }: ModeParams): Promise<ClaudePermissionMode> => {
  const session = await getSessionById(db, AUTO_SEED_SESSION);
  if (session === null) {
    throw new Error('session missing');
  }
  return readSessionToolMode({ db, session });
};

describe('the mode chosen for new sessions while a Lead runs', () => {
  it('keeps every turn of the session on Read only, whatever the level', async () => {
    const { db } = await makeAutoWorld();
    await choose({ db, workspace: 'plan' });
    await writeAutoLevel({ db, target, level: 5 });

    expect(await toolModeOf({ db })).toBe('plan');
  });

  it.each(PROVIDER_IDS)('writes nothing on %s', async (provider) => {
    const { db } = await makeAutoWorld();
    await choose({ db, workspace: 'plan' });

    expect(resolveModeFor({ provider, mode: await toolModeOf({ db }) })).toBe('plan');
  });

  it('leaves the level alone when nobody chose a mode', async () => {
    const { db } = await makeAutoWorld();

    expect(await toolModeOf({ db })).toBe('bypassPermissions');
    expect(await readSessionReach({ db, sessionId: AUTO_SEED_SESSION })).toEqual({
      level: 3,
      mode: 'bypassPermissions',
    });
  });

  it('does not take a mode an earlier level wrote on the session for a choice', async () => {
    const { db } = await makeAutoWorld();
    await choose({ db, session: 'default' });
    await writeAutoLevel({ db, target, level: 3 });

    expect(await toolModeOf({ db })).toBe('bypassPermissions');
  });

  it('keeps Read only picked in the session, because no level writes it', async () => {
    const { db } = await makeAutoWorld();
    await choose({ db, session: 'plan' });

    expect(await toolModeOf({ db })).toBe('plan');
  });

  it('keeps the level when it is the stricter one', async () => {
    const { db } = await makeAutoWorld();
    await choose({ db, workspace: 'acceptEdits' });
    await writeAutoLevel({ db, target, level: 1 });

    expect(await toolModeOf({ db })).toBe('default');
  });

  it('asks before a push, an agent and a project even when the level is raised later', async () => {
    const { db } = await makeAutoWorld();
    await choose({ db, workspace: 'plan' });
    await writeAutoLevel({ db, target, level: 4 });

    const { rows, level } = await readLeadPermissions({ db, target: { treeId: WORLD_TREE } });
    expect(level).toBe(1);
    expect(rows).toMatchObject({ startWriters: 'ask', push: 'ask', addProject: 'ask' });
    expect(await readPublishPermissions({ db, treeId: WORLD_TREE })).toMatchObject({
      push: 'ask',
      forcePush: 'ask',
    });
    expect(await readAutoLevel({ db, target })).toBe(4);
  });

  it('gives the picked level back once the mode is loosened', async () => {
    const { db } = await makeAutoWorld();
    await choose({ db, workspace: 'default' });
    await writeAutoLevel({ db, target, level: 4 });
    expect(await toolModeOf({ db })).toBe('default');

    await choose({ db, workspace: 'bypassPermissions' });

    expect(await toolModeOf({ db })).toBe('bypassPermissions');
    expect((await readSessionReach({ db, sessionId: AUTO_SEED_SESSION })).level).toBe(4);
  });
});
