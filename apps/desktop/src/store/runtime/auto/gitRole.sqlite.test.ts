import { describe, expect, it } from 'vitest';
import { publishOfResult, type HostActionOutcome } from '@goodboy/core/auto';
import { getAutoGrant, listAutoDelegations } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { readAutoTreeViews } from '../../slices/auto-view/readAutoTreeViews';
import { createAskAnswerer } from './asks/createAskAnswerer';
import { leadAsksOf } from './asks/leadAsksOf';
import { parseLeadAskId } from './asks/parseLeadAskId';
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

const RETARGET = '<<pr-retarget base="main">><</pr-retarget>>';
const CLOSE = '<<pr-close>><</pr-close>>';
const DELETE = '<<branch-delete name="release-2.4">><</branch-delete>>';

const gitChild = {
  role: 'git',
  task: 'retarget the ledger export and delete its old base',
  reason: 'branch and history work is the work of the git agent',
  mount: LEDGER_MOUNT.id,
};

const worldOf = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  await writeAutoLevel({
    db: world.state.world.db,
    target: { sessionId: AUTO_SEED_SESSION },
    level: 4,
  });
  await userSays({ world, id: 'outbox-user-1', text: 'retarget the export and drop the old base' });
  return world;
};

type RunParams = {
  readonly world: RuntimeWorld;
  readonly child?: Readonly<Record<string, unknown>>;
  readonly lines: ReadonlyArray<string>;
};

const runChild = async ({ world, child = gitChild, lines }: RunParams): Promise<void> => {
  const outcome = await autoDelegates({ world, spec: { children: [child] } });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  const turn = world.state.ports.childTurns[0];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  world.state.world.clock.advance({ ms: 1_000 });
  await childTurnEnds({
    world,
    index: 0,
    text: [...lines, `Done.\n<<step-done id="${turn.childAgentId}">>`].join('\n'),
  });
};

const delegationsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const asksOf = async (world: RuntimeWorld) => {
  const views = await readAutoTreeViews({ db: world.state.world.db, sessionId: AUTO_SEED_SESSION });
  return views.flatMap((view) => leadAsksOf({ view }));
};

const answererOf = (world: RuntimeWorld) => createAskAnswerer({ runtimeOf: () => world.runtime });

const askedDelete = ({ action }: { readonly action: { readonly kind: string } }) =>
  action.kind === 'deleteBranch'
    ? ({
        kind: 'asked',
        line: 'Asked the user to allow: delete the remote branch release-2.4',
      } as const)
    : ({ kind: 'done', line: `${action.kind} done` } as const);

const RENAME = '<<branch-rename from="hl/old-export" to="fix/ledger-export">><</branch-rename>>';
const DROP = '<<area-drop mount="notify-relay">><</area-drop>>';

describe('the git agent and the marked host actions', () => {
  it('renames a branch and drops an area through the host port, one fact line each', async () => {
    const world = await worldOf();
    await runChild({ world, lines: [RENAME, DROP] });

    expect(world.state.ports.hostActions.map((call) => call.action)).toEqual([
      { kind: 'renameBranch', from: 'hl/old-export', to: 'fix/ledger-export' },
      { kind: 'dropArea', mount: 'notify-relay' },
    ]);
    const said = JSON.stringify((await delegationsOf(world))[0]?.result);
    expect(said).toContain('Did renameBranch. Did dropArea.');
  });

  it('ignores a rename and a drop written by a scribe', async () => {
    const world = await worldOf();
    await runChild({
      world,
      child: {
        role: 'scribe',
        task: 'answer the review thread of the ledger export',
        reason: 'comments are the work of a scribe',
        mount: LEDGER_MOUNT.id,
      },
      lines: [RENAME, DROP],
    });

    expect(world.state.ports.hostActions).toEqual([]);
  });

  it('retargets through the host port, naming the mount, and completes', async () => {
    const world = await worldOf();
    await runChild({ world, lines: [RETARGET] });

    const { hostActions } = world.state.ports;
    expect(hostActions).toHaveLength(1);
    expect(hostActions[0]).toMatchObject({
      mountId: LEDGER_MOUNT.id,
      action: { kind: 'retarget', base: 'main' },
    });
    expect((await delegationsOf(world))[0]?.outcome).toBe('completed');
  });

  it('fails the delegation with the host error and keeps the failure for a retry', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome((): HostActionOutcome => ({
      kind: 'failed',
      line: 'Could not change the base of the pull request to main: base branch not found',
    }));
    await runChild({ world, lines: [RETARGET] });

    const [delegation] = await delegationsOf(world);
    expect(delegation?.outcome).toBe('failed');
    expect(JSON.stringify(delegation)).toContain('base branch not found');
  });

  it('keys a retarget by the tree and the base so a retry with the same key does nothing', async () => {
    const world = await worldOf();
    await runChild({ world, lines: [RETARGET, RETARGET] });

    const keys = world.state.ports.hostActions.map((call) => call.key);
    expect(keys).toHaveLength(2);
    expect(new Set(keys).size).toBe(1);
  });

  it('ignores a retarget marker written by a scribe', async () => {
    const world = await worldOf();
    await runChild({
      world,
      child: {
        role: 'scribe',
        task: 'answer the review thread of the ledger export',
        reason: 'comments are the work of a scribe',
        mount: LEDGER_MOUNT.id,
      },
      lines: [RETARGET, '<<pr-comment>>Ready.<</pr-comment>>'],
    });

    expect(world.state.ports.hostActions.map((call) => call.action.kind)).toEqual(['comment']);
  });

  it('ignores a comment marker written by the git agent', async () => {
    const world = await worldOf();
    await runChild({ world, lines: ['<<pr-comment>>Ready.<</pr-comment>>', RETARGET] });

    expect(world.state.ports.hostActions.map((call) => call.action.kind)).toEqual(['retarget']);
  });
});

describe('closing a pull request from the git agent', () => {
  const closeChild = {
    role: 'git',
    task: 'Close the superseded pull request with gh pr close and keep the branch.',
    reason: 'closing a pull request is the work of the git agent',
    mount: LEDGER_MOUNT.id,
  };

  it('starts a git child whose task says gh pr close', async () => {
    const world = await worldOf();
    const outcome = await autoDelegates({ world, spec: { children: [closeChild] } });

    expect(outcome.isOk).toBe(true);
  });

  it('closes through the host port, naming the mount, and completes', async () => {
    const world = await worldOf();
    await runChild({ world, child: closeChild, lines: [CLOSE] });

    const { hostActions } = world.state.ports;
    expect(hostActions).toHaveLength(1);
    expect(hostActions[0]).toMatchObject({ mountId: LEDGER_MOUNT.id, action: { kind: 'close' } });
    expect((await delegationsOf(world))[0]?.outcome).toBe('completed');
  });

  it('fails the delegation with the error when the close fails', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome((): HostActionOutcome => ({
      kind: 'failed',
      line: 'Could not close the pull request and keep its branch: Pull request is not open',
    }));
    await runChild({ world, child: closeChild, lines: [CLOSE] });

    const [delegation] = await delegationsOf(world);
    expect(delegation?.outcome).toBe('failed');
    expect(JSON.stringify(delegation)).toContain('Pull request is not open');
  });

  it('ignores a close marker written by a scribe', async () => {
    const world = await worldOf();
    await runChild({
      world,
      child: {
        role: 'scribe',
        task: 'answer the review thread of the ledger export',
        reason: 'comments are the work of a scribe',
        mount: LEDGER_MOUNT.id,
      },
      lines: [CLOSE, '<<pr-comment>>Ready.<</pr-comment>>'],
    });

    expect(world.state.ports.hostActions.map((call) => call.action.kind)).toEqual(['comment']);
  });

  it('starts a git child asked to comment and gives no advice', async () => {
    const world = await worldOf();
    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          {
            ...closeChild,
            task: 'Comment on the pull request with gh pr comment saying it is superseded.',
          },
        ],
      },
    });

    expect(outcome.isOk).toBe(true);
    expect(JSON.stringify(outcome)).not.toMatch(/cannot|fits the|narrower/);
  });

  it('starts a scribe asked to close and gives no advice', async () => {
    const world = await worldOf();
    const outcome = await autoDelegates({
      world,
      spec: { children: [{ ...closeChild, role: 'scribe' }] },
    });

    expect(outcome.isOk).toBe(true);
    expect(JSON.stringify(outcome)).not.toContain('<<pr-close>>');
  });
});

describe('deleting a remote branch', () => {
  it('raises an ask and deletes nothing yet', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(askedDelete);
    await runChild({ world, lines: [DELETE] });

    const asks = await asksOf(world);
    expect(asks).toHaveLength(1);
    expect(asks[0]).toMatchObject({ kind: 'branch_delete', subject: 'release-2.4' });
    expect(world.state.ports.hostActions.every((call) => call.isConfirmed !== true)).toBe(true);
    expect(JSON.stringify((await delegationsOf(world))[0]?.result)).toContain('Asked the user');
  });

  it('deletes after Allow, names the target and tells the Lead', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(askedDelete);
    await runChild({ world, lines: [DELETE] });
    world.state.ports.setHostActionOutcome(() => ({ kind: 'done', line: 'Did delete' }));
    const [ask] = await asksOf(world);

    const result = await answererOf(world)({ askId: ask?.id ?? '', answer: 'allow' });

    expect(result).toBe('allowed');
    const confirmed = world.state.ports.hostActions.filter((call) => call.isConfirmed === true);
    expect(confirmed).toHaveLength(1);
    expect(confirmed[0]).toMatchObject({
      mountId: LEDGER_MOUNT.id,
      action: { kind: 'deleteBranch', name: 'release-2.4' },
    });
    const ref = parseLeadAskId({ askId: ask?.id ?? '' });
    if (ref?.kind !== 'grant') {
      throw new Error('a grant ask was expected');
    }
    const grant = await getAutoGrant({ db: world.state.world.db, grantId: ref.grantId });
    expect(grant?.state).toBe('allowed');
    expect(await asksOf(world)).toEqual([]);
  });

  it('deletes nothing after Deny and leaves the ask answered', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(askedDelete);
    await runChild({ world, lines: [DELETE] });
    const [ask] = await asksOf(world);

    const result = await answererOf(world)({ askId: ask?.id ?? '', answer: 'decline' });

    expect(result).toBe('declined');
    expect(world.state.ports.hostActions.filter((call) => call.isConfirmed === true)).toEqual([]);
    expect(await asksOf(world)).toEqual([]);
  });

  it('keeps the ask when the host call fails after Allow, so it can be retried', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(askedDelete);
    await runChild({ world, lines: [DELETE] });
    world.state.ports.setHostActionOutcome(() => ({
      kind: 'failed',
      line: 'Could not delete the remote branch release-2.4: pull request #41 still uses it as its base. Retarget it first',
    }));
    const [ask] = await asksOf(world);

    await expect(answererOf(world)({ askId: ask?.id ?? '', answer: 'allow' })).rejects.toThrow(
      'Retarget it first',
    );

    expect(await asksOf(world)).toHaveLength(1);
    world.state.ports.setHostActionOutcome(() => ({ kind: 'done', line: 'Did delete' }));
    expect(await answererOf(world)({ askId: ask?.id ?? '', answer: 'allow' })).toBe('allowed');
  });

  it('deletes nothing when Stop lands before the Allow is claimed', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(askedDelete);
    await runChild({ world, lines: [DELETE] });
    world.state.ports.setHostActionOutcome(() => ({ kind: 'done', line: 'Did delete' }));
    const [ask] = await asksOf(world);
    await world.state.world.db.execute(
      "UPDATE auto_trees SET stop_state = 'requested' WHERE id = ?",
      [world.treeId],
    );

    const result = await answererOf(world)({ askId: ask?.id ?? '', answer: 'allow' });

    expect(result).toBe('settled');
    expect(world.state.ports.hostActions.filter((call) => call.isConfirmed === true)).toEqual([]);
  });

  it('answers a second Allow once', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(askedDelete);
    await runChild({ world, lines: [DELETE] });
    world.state.ports.setHostActionOutcome(() => ({ kind: 'done', line: 'Did delete' }));
    const [ask] = await asksOf(world);
    const answerer = answererOf(world);

    await answerer({ askId: ask?.id ?? '', answer: 'allow' });
    const again = await answerer({ askId: ask?.id ?? '', answer: 'allow' });

    expect(again).toBe('settled');
    expect(world.state.ports.hostActions.filter((call) => call.isConfirmed === true)).toHaveLength(
      1,
    );
  });

  it('fails the delegation when the host refuses it, and raises no ask', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(() => ({
      kind: 'failed',
      line: 'Could not delete the remote branch release-2.4: release-2.4 is the default branch',
    }));
    await runChild({ world, lines: [DELETE] });

    expect((await delegationsOf(world))[0]?.outcome).toBe('failed');
    expect(await asksOf(world)).toEqual([]);
  });
});

describe('a force push by the git agent', () => {
  it('still waits for the user and keeps a backup', async () => {
    const world = await worldOf();
    world.state.ports.setRemoteReads(LEDGER_MOUNT.worktreePath ?? '', [
      { kind: 'sha', branch: 'ak/ledger-export', sha: 'remote111' },
    ]);
    world.state.ports.setAncestry(LEDGER_MOUNT.worktreePath ?? '', false);
    await runChild({
      world,
      child: { ...gitChild, publish: 'push' },
      lines: [],
    });

    expect(world.state.ports.pushes).toEqual([]);
    expect(publishOfResult({ result: (await delegationsOf(world))[0]?.result })).toMatchObject({
      mode: 'force',
      state: 'awaiting_confirm',
    });
    expect(world.state.ports.backups.length).toBeGreaterThan(0);
    expect((await asksOf(world))[0]?.kind).toBe('push');
  });
});

describe('routing branch and history work to the git agent', () => {
  it.each([
    ['scribe', 'change the base of the pull request to main'],
    ['scribe', 'squash the commits of the ledger export'],
    ['implementer', 'delete the remote branch release-2.4'],
    ['implementer', 'rebase the ledger export onto main and force push it'],
  ])('starts a %s child asked to %s as it is, with no advice', async (role, task) => {
    const world = await worldOf();
    const outcome = await autoDelegates({
      world,
      spec: {
        children: [{ role, task, reason: 'the task needs it', mount: LEDGER_MOUNT.id }],
      },
    });

    expect(outcome.isOk).toBe(true);
    expect(JSON.stringify(outcome)).not.toMatch(/cannot|fits the|narrower/);
  });

  it('accepts the same task for the git agent', async () => {
    const world = await worldOf();
    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          {
            role: 'git',
            task: 'squash the commits of the ledger export',
            reason: 'history work',
            mount: LEDGER_MOUNT.id,
          },
        ],
      },
    });

    expect(outcome.isOk).toBe(true);
  });
});
