import { describe, expect, it, vi } from 'vitest';
import { publishOfResult } from '@goodboy/core/auto';
import { archiveSession, listAutoDelegations, purgeSessionForDelete } from '@goodboy/db';
import { readForceAllowed, rememberForceAllowed } from '@goodboy/db/force-allowed';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { writeAutoLevel } from './level/writeAutoLevel';
import { LEDGER_MOUNT } from './testing/fakePorts';
import { END, START } from './testing/publishWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const PROJECT = 'project-ledger-core';
const BRANCH = 'ak/ledger-export';
const PATH = LEDGER_MOUNT.worktreePath ?? '';

type AdoptParams = {
  readonly world: RuntimeWorld;
  readonly branch: string;
  readonly base: string | null;
};

const adopt = async ({ world, branch, base }: AdoptParams) => {
  const { db } = world.state.world;
  await db.execute(
    "INSERT INTO projects (id, workspace_id, name, root_path, kind, created_at, updated_at) VALUES (?, ?, ?, ?, 'repo', 0, 0)",
    [PROJECT, WORKSPACE, 'ledger-core', '/work/harborline/ledger-core'],
  );
  await db.execute(
    "UPDATE session_worktrees SET branch = ?, base_branch = ?, branch_origin = 'adopted', project_id = ? WHERE id = ?",
    [branch, base, PROJECT, LEDGER_MOUNT.id],
  );
};

type WorldParams = {
  readonly branch?: string;
  readonly base?: string | null;
};

const worldOf = async ({ branch = BRANCH, base = 'main' }: WorldParams = {}) => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(PATH, [START, END]);
  await writeAutoLevel({
    db: world.state.world.db,
    target: { sessionId: AUTO_SEED_SESSION },
    level: 3,
  });
  await adopt({ world, branch, base });
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  return world;
};

const done = (childAgentId: string) => `Done.\n<<step-done id="${childAgentId}">>`;

type RunParams = {
  readonly world: RuntimeWorld;
  readonly index: number;
  readonly hasUnseen?: boolean;
};

const runPush = async ({ world, index, hasUnseen = false }: RunParams) => {
  world.state.ports.setRemoteReads(PATH, [{ kind: 'sha', branch: BRANCH, sha: 'remote111' }]);
  world.state.ports.setAncestry(PATH, false);
  world.state.ports.setCommitRange(PATH, 'abc123~1', 'abc123', [
    { sha: 'abc123', subject: 'Add the export', author: 'ak@harborline.test' },
  ]);
  if (hasUnseen) {
    const laptop = { sha: 'lap111', subject: 'Draft', author: 'ak@harborline.test' };
    world.state.ports.setCommitRange(PATH, 'abc123', 'remote111', [laptop]);
    world.state.ports.setCommitRange(PATH, 'base000', 'remote111', [laptop]);
  }
  const outcome = await autoDelegates({
    world,
    spec: {
      children: [
        {
          role: 'implementer',
          task: 'add the export to ledger-core',
          reason: 'a code change',
          mount: LEDGER_MOUNT.id,
          publish: 'push',
        },
      ],
    },
    requestId: `request-${index + 1}`,
  });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  const turn = world.state.ports.childTurns[index];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  await childTurnEnds({ world, index, text: done(turn.childAgentId) });
};

const rowsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const recordsOf = async (world: RuntimeWorld) =>
  (await rowsOf(world)).map((row) => publishOfResult({ result: row.result }));

const statesOf = async (world: RuntimeWorld) =>
  (await recordsOf(world)).map((record) => record?.state).sort();

type ConfirmParams = {
  readonly world: RuntimeWorld;
  readonly isRemembered: boolean;
};

const confirmLast = async ({ world, isRemembered }: ConfirmParams) => {
  const waiting = (await rowsOf(world)).find(
    (row) => publishOfResult({ result: row.result })?.state === 'awaiting_confirm',
  );
  if (waiting === undefined) {
    throw new Error('a push waiting for an answer was expected');
  }
  return world.runtime.publish({ act: 'confirm', delegationIds: [waiting.id], isRemembered });
};

const rememberedOf = (world: RuntimeWorld) =>
  readForceAllowed({ db: world.state.world.db, workspaceId: WORKSPACE });

describe('the answer to a force push ask on an adopted branch', () => {
  it('asks once, then pushes the next force push of that branch in that session', async () => {
    const world = await worldOf();
    await runPush({ world, index: 0 });

    expect(await statesOf(world)).toEqual(['awaiting_confirm']);
    const result = await confirmLast({ world, isRemembered: true });

    expect(result.rows[0]?.rememberFailure).toBeUndefined();
    expect(world.state.ports.pushes).toHaveLength(1);
    expect(await rememberedOf(world)).toMatchObject([
      { sessionId: AUTO_SEED_SESSION, projectId: PROJECT, branch: BRANCH },
    ]);

    await runPush({ world, index: 1 });

    expect(world.state.ports.pushes).toHaveLength(2);
    expect(await statesOf(world)).toEqual(['pushed', 'pushed']);
  });

  it('keeps nothing when it is answered without the box', async () => {
    const world = await worldOf();
    await runPush({ world, index: 0 });
    await confirmLast({ world, isRemembered: false });
    await runPush({ world, index: 1 });

    expect(await rememberedOf(world)).toEqual([]);
    expect(world.state.ports.pushes).toHaveLength(1);
    expect(await statesOf(world)).toEqual(['awaiting_confirm', 'pushed']);
  });

  it('asks again on another branch of the same session', async () => {
    const world = await worldOf();
    await rememberForceAllowed({
      db: world.state.world.db,
      workspaceId: WORKSPACE,
      base: 'main',
      entry: { sessionId: AUTO_SEED_SESSION, projectId: PROJECT, branch: 'ak/other', allowedAt: 1 },
    });
    await runPush({ world, index: 0 });

    expect(world.state.ports.pushes).toEqual([]);
    expect(await statesOf(world)).toEqual(['awaiting_confirm']);
  });

  it('asks again for another session', async () => {
    const world = await worldOf();
    await rememberForceAllowed({
      db: world.state.world.db,
      workspaceId: WORKSPACE,
      base: 'main',
      entry: { sessionId: 'session-northwind', projectId: PROJECT, branch: BRANCH, allowedAt: 1 },
    });
    await runPush({ world, index: 0 });

    expect(world.state.ports.pushes).toEqual([]);
    expect(await statesOf(world)).toEqual(['awaiting_confirm']);
  });

  it('is never kept for the base branch of the mount', async () => {
    const world = await worldOf({ base: BRANCH });
    await runPush({ world, index: 0 });
    const result = await confirmLast({ world, isRemembered: true });

    expect(result.rows[0]?.rememberFailure).toBe('This branch always asks, so nothing was kept');
    expect(await rememberedOf(world)).toEqual([]);
  });

  it('still asks when files changed or origin has commits the run never saw', async () => {
    const world = await worldOf();
    await runPush({ world, index: 0 });
    await confirmLast({ world, isRemembered: true });
    await runPush({ world, index: 1, hasUnseen: true });

    expect(world.state.ports.pushes).toHaveLength(1);
    expect(await statesOf(world)).toEqual(['awaiting_confirm', 'pushed']);
    const waiting = (await recordsOf(world)).find((record) => record?.state === 'awaiting_confirm');

    expect(waiting).toMatchObject({ unseenCommits: 1 });
  });

  it('is forgotten when the session is archived or deleted', async () => {
    for (const forget of ['archive', 'delete'] as const) {
      const world = await worldOf();
      await runPush({ world, index: 0 });
      await confirmLast({ world, isRemembered: true });
      const { db } = world.state.world;
      if (forget === 'archive') {
        await archiveSession(db, AUTO_SEED_SESSION);
      } else {
        await purgeSessionForDelete({ db, id: AUTO_SEED_SESSION });
      }

      expect(await rememberedOf(world)).toEqual([]);
    }
  });

  it('shows the failure and pushes only this time when the answer cannot be saved', async () => {
    const world = await worldOf();
    await runPush({ world, index: 0 });
    const { db } = world.state.world;
    const execute = db.execute.bind(db);
    vi.spyOn(db, 'execute').mockImplementation((sql, params) =>
      sql.includes('workspace_values')
        ? Promise.reject(new Error('disk is full'))
        : execute(sql, params),
    );
    const result = await confirmLast({ world, isRemembered: true });
    vi.restoreAllMocks();

    expect(result.rows[0]?.rememberFailure).toContain('disk is full');
    expect(world.state.ports.pushes).toHaveLength(1);
    expect(await rememberedOf(world)).toEqual([]);
    await runPush({ world, index: 1 });

    expect(await statesOf(world)).toEqual(['awaiting_confirm', 'pushed']);
  });
});
