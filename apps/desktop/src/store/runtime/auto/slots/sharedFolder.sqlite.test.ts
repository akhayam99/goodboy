import { describe, expect, it } from 'vitest';
import { getAutoTree, listAutoDelegations, listAutoOutbox, readAutoRunSlots } from '@goodboy/db';
import { launchingIds } from './launchingIds';
import type { ChildStartOutcome } from '../ports';
import { LEDGER_MOUNT, NOTIFY_MOUNT } from '../testing/fakePorts';
import {
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  restartedWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const WRITERS = {
  action: 'delegate',
  requestId: 'request-writers',
  children: ['export', 'retry', 'audit'].map((area) => ({
    role: 'implementer',
    task: `change the ${area} code of ledger-core`,
    reason: 'a change',
    mount: LEDGER_MOUNT.id,
  })),
};

const NOTE = 'are they all running?';

const started = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 40 });
  await userSays({
    world,
    id: 'outbox-user-1',
    text: 'change the export, the retry and the audit',
  });
  await autoTurnEndsWithBlock({ world, block: WRITERS });
  return world;
};

const statesOf = async (world: RuntimeWorld) =>
  (await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })).map(
    (row) => row.state,
  );

const phaseOf = async (world: RuntimeWorld) =>
  (await getAutoTree({ db: world.state.world.db, treeId: world.treeId }))?.phase;

const noteStateOf = async (world: RuntimeWorld) =>
  (await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId })).find(
    (row) => String(row.id) === 'outbox-note',
  )?.state;

const endWriter = async (world: RuntimeWorld, index: number, said: string) => {
  const turn = world.state.ports.childTurns[index];
  if (turn === undefined) {
    throw new Error(`writer turn ${index} was expected`);
  }
  await childTurnEnds({
    world,
    index,
    text: `${said}\n<<step-done id="${turn.childAgentId}">>`,
  });
};

const resultTurnsOf = (world: RuntimeWorld) =>
  world.state.ports.autoTurns.filter((turn) => turn.text.includes('RESULTS FROM YOUR AGENTS'));

describe('writers that share one folder', () => {
  it('start one after another, and the ones that wait hold no slot', async () => {
    const world = await started();
    const db = world.state.world.db;

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(await statesOf(world)).toEqual(['running', 'accepted', 'accepted']);
    expect((await readAutoRunSlots({ db, treeId: world.treeId })).running).toBe(1);

    world.state.world.clock.advance({ ms: 45 * 60_000 });
    await endWriter(world, 0, 'Changed the export.');

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(await statesOf(world)).toEqual(['running', 'running', 'accepted']);
    expect(world.errors).toEqual([]);
  });

  it('reads the folder again when the next one starts, after the changes of the one before', async () => {
    const world = await started();
    world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [
      { head: 'def456', entries: [], isPartial: false },
    ]);

    await endWriter(world, 0, 'Changed the export.');

    const rows = await world.state.world.db.select<{ readonly baseline_json: string }>(
      'SELECT baseline_json FROM auto_attempts WHERE id = ?',
      [String(world.state.ports.childTurns[1]?.attemptId)],
    );
    expect(rows[0]?.baseline_json).toContain('def456');
    expect(rows[0]?.baseline_json).not.toContain('abc123');
  });

  it('wake the Lead once, when the last one ends', async () => {
    const world = await started();

    await endWriter(world, 0, 'Changed the export.');
    await endWriter(world, 1, 'Changed the retry.');
    expect(resultTurnsOf(world)).toHaveLength(0);

    await endWriter(world, 2, 'Changed the audit.');
    const turns = resultTurnsOf(world);
    expect(turns).toHaveLength(1);
    for (const said of ['Changed the export', 'Changed the retry', 'Changed the audit']) {
      expect(turns[0]?.text).toContain(said);
    }
  });

  it('go on to the next one when the one that works dies', async () => {
    const world = await started();

    await childTurnEnds({
      world,
      index: 0,
      text: '',
      overrides: { exit: 'error' },
    });

    const [first, next] = world.state.ports.childTurns;
    expect(next).toBeDefined();
    expect(next?.delegationId).not.toBe(first?.delegationId);
    const slots = await readAutoRunSlots({ db: world.state.world.db, treeId: world.treeId });
    expect(slots.running).toBe(1);
    expect(world.errors).toEqual([]);
  });

  it('hold back a git agent and a CI fixer too, which change the same files', async () => {
    const world = await makeRuntimeWorld({ capUsd: 40 });
    await userSays({ world, id: 'outbox-user-1', text: 'change it, clean the history, fix CI' });
    await autoTurnEndsWithBlock({
      world,
      block: {
        ...WRITERS,
        children: ['implementer', 'git', 'ci-fixer', 'scout'].map((role) => ({
          role,
          task: `do the ${role} work of ledger-core`,
          reason: 'a change',
          mount: LEDGER_MOUNT.id,
        })),
      },
    });

    expect(world.state.ports.childTurns.map((turn) => turn.role).sort()).toEqual([
      'implementer',
      'scout',
    ]);
    expect(await statesOf(world)).toEqual(['running', 'accepted', 'accepted', 'running']);
  });

  it('do not wait for a writer of another folder', async () => {
    const world = await makeRuntimeWorld({ capUsd: 40 });
    await userSays({ world, id: 'outbox-user-1', text: 'change both' });
    await autoTurnEndsWithBlock({
      world,
      block: {
        ...WRITERS,
        children: [LEDGER_MOUNT.id, NOTIFY_MOUNT.id].map((mount) => ({
          role: 'implementer',
          task: `change ${mount}`,
          reason: 'a change',
          mount,
        })),
      },
    });

    expect(world.state.ports.childTurns).toHaveLength(2);
  });

  it('tell the next one to keep the work of the one that stopped to ask', async () => {
    const world = await started();

    await childTurnEnds({
      world,
      index: 0,
      text: 'I am stuck.\n<<ctx-question blocking="true">>Round up or down?<</ctx-question>>',
    });

    expect(await statesOf(world)).toEqual(['paused', 'running', 'accepted']);
    expect(world.state.ports.childTurns[0]?.text).not.toContain('waits for an answer');
    expect(world.state.ports.childTurns[1]?.text).toContain(
      'An agent that waits for an answer left work in this folder',
    );
  });

  it('stop with the run, so none starts later', async () => {
    const world = await started();

    await world.runtime.stop(world.treeId);
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(await statesOf(world)).toEqual(['settled', 'settled', 'settled']);
  });

  it('start after a restart, each once, while a second window starts none', async () => {
    const world = await started();
    const first = world.state.ports.childTurns[0];
    if (first === undefined) {
      throw new Error('a writer turn was expected');
    }
    world.state.ports.runOutcomes.set(first.runId, {
      assistantText: `Changed the export.\n<<step-done id="${first.childAgentId}">>`,
      exit: 'ok',
      costUsd: 0.2,
    });

    const restarted = restartedWorld({ world });
    const second = restartedWorld({ world, isLeaseLapsed: false });
    await Promise.all([
      restarted.runtime.recover(world.treeId),
      second.runtime.recover(world.treeId),
    ]);
    await restarted.runtime.settled();
    await second.runtime.settled();

    const fresh = [...restarted.state.ports.childTurns, ...second.state.ports.childTurns];
    expect(fresh).toHaveLength(1);
    expect(fresh[0]?.delegationId).not.toBe(first.delegationId);
    expect(await statesOf(world)).toContain('accepted');
  });
});

describe('a message of the user while writers share one folder', () => {
  it('reaches the Lead at once, and the agents go on', async () => {
    const world = await started();

    await userSays({ world, id: 'outbox-note', text: NOTE });

    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(NOTE);
    expect(await noteStateOf(world)).toBe('accepted');
    expect(await statesOf(world)).toEqual(['running', 'accepted', 'accepted']);

    await autoTurnEnds({ world, text: 'One works, two wait for its folder.' });
    await endWriter(world, 0, 'Changed the export.');
    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(world.errors).toEqual([]);
  });

  it('reaches the Lead while a start waits for a folder another session holds', async () => {
    const world = await makeRuntimeWorld({ capUsd: 40 });
    const ports = world.state.ports;
    const start = ports.startChildTurn;
    const gate: { open: () => void } = { open: () => undefined };
    const held = new Promise<void>((resolve) => {
      gate.open = resolve;
    });
    const slowPorts = {
      ...ports,
      startChildTurn: async (params: Parameters<typeof start>[0]): Promise<ChildStartOutcome> => {
        await held;
        return start(params);
      },
    };
    Object.assign(world.state.ctx, { ports: slowPorts });
    await userSays({ world, id: 'outbox-user-1', text: 'change the export' });
    const turn = ports.autoTurns.at(-1);
    if (turn === undefined) {
      throw new Error('a Lead turn was expected');
    }
    void autoTurnEndsWithBlock({
      world,
      block: { ...WRITERS, children: WRITERS.children.slice(0, 1) },
    });
    await expect.poll(() => statesOf(world)).toEqual(['starting']);
    await expect.poll(() => phaseOf(world)).toBe('waiting');

    void userSays({ world, id: 'outbox-note', text: NOTE });
    await expect.poll(() => noteStateOf(world)).toBe('accepted');
    expect(ports.autoTurns.at(-1)?.text).toContain(NOTE);
    expect(await statesOf(world)).toEqual(['starting']);

    gate.open();
    await expect.poll(() => statesOf(world)).toEqual(['running']);
    expect(ports.childTurns).toHaveLength(1);
    expect(launchingIds.size).toBe(0);
    expect(world.errors).toEqual([]);
  });
});
