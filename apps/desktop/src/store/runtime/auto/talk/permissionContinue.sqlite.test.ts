import { describe, expect, it } from 'vitest';
import { AUTO_TREE_LIMITS, isRefusalPayload } from '@goodboy/core/auto';
import { getAutoTree, listAutoDelegations, listAutoOutbox } from '@goodboy/db';
import {
  autoDelegates,
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const NOTIFY = {
  role: 'implementer',
  task: 'add the notify hook',
  reason: 'a code change',
  mount: 'mount-notify-relay',
};

const GRANT = 'Bash(pnpm install)';

const blockedText = ({ world }: WorldParams) => {
  const id = world.state.ports.childTurns.at(-1)?.childAgentId ?? '';
  return `Could not install.\n<<step-done id="${id}" status="returned" needs="shell">>\nI need to run pnpm install in notify-relay.`;
};

const blockedChild = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-user-1', text: 'reinstall dependencies' });
  await autoDelegates({ world, spec: { children: [NOTIFY] } });
  await autoTurnEnds({ world });
  await childTurnEnds({ world, index: 0, text: blockedText({ world }) });
  await autoTurnEnds({ world, text: 'The implementer needs a shell.' });
  await autoTurnEnds({ world, text: 'Still waiting on a shell.' });
  return world;
};

type WorldParams = {
  readonly world: RuntimeWorld;
};

const closedAsksOf = ({ world }: WorldParams) =>
  world.state.ports.retiredAsks.filter((retired) => retired.isHopelessOnly !== true);

const childOf = async (world: RuntimeWorld) => {
  const [first] = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
  if (first === undefined) {
    throw new Error('a delegation was expected');
  }
  return first.childAgentId;
};

const allow = async (world: RuntimeWorld) =>
  world.runtime.continueChild({
    childAgentId: await childOf(world),
    text: 'Permission granted. Continue.',
    from: 'user',
    permissionOnceAllows: [GRANT],
    isPermissionAnswer: true,
    settleWaitMs: 200,
  });

describe('a permission answer continues the child that asked', () => {
  it('carries the grant into the start of the retried child', async () => {
    const world = await blockedChild();
    const outcome = await allow(world);
    await world.runtime.settled();

    expect(outcome).toMatchObject({ kind: 'continued' });
    expect(world.state.ports.childTurns.at(-1)?.permissionOnceAllows).toEqual([GRANT]);
    const rows = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
    const continued = rows.filter((row) => row.requestId.startsWith('continue-'));
    expect(continued.length).toBeGreaterThan(0);
    expect(continued.map((row) => row.spawnedByRunId)).toEqual(continued.map(() => null));
  });

  it('stops at the cap, and the Lead hears the same blocked return once', async () => {
    const world = await blockedChild();
    const wakes = world.state.ports.autoTurns.length;
    const outcomes: Array<string> = [];
    for (let round = 0; round < 4; round += 1) {
      const outcome = await allow(world);
      await world.runtime.settled();
      outcomes.push(outcome.kind === 'refused' ? outcome.code : outcome.kind);
      if (outcome.kind !== 'continued') {
        break;
      }
      await childTurnEnds({
        world,
        index: world.state.ports.childTurns.length - 1,
        text: blockedText({ world }),
      });
    }

    expect(outcomes).toEqual([
      ...Array.from({ length: AUTO_TREE_LIMITS.returnsPerDelegation }, () => 'continued'),
      'return_limit',
    ]);
    expect(world.state.ports.autoTurns.length).toBe(wakes);
    const rows = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
    expect(rows).toHaveLength(AUTO_TREE_LIMITS.returnsPerDelegation + 1);
  });

  it('wakes the Lead when the retried child blocks on a different command', async () => {
    const world = await blockedChild();
    const wakes = world.state.ports.autoTurns.length;
    await allow(world);
    await world.runtime.settled();
    const id = world.state.ports.childTurns.at(-1)?.childAgentId ?? '';
    await childTurnEnds({
      world,
      index: world.state.ports.childTurns.length - 1,
      text: `Could not build.\n<<step-done id="${id}" status="returned" needs="shell">>\nI need to run pnpm build in notify-relay.`,
    });
    await world.runtime.settled();

    expect(world.state.ports.autoTurns.length).toBeGreaterThan(wakes);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('pnpm build');
  });

  it('refuses once the tree finished, and closes the ask of that child', async () => {
    const world = await blockedChild();
    await world.state.ctx.db.execute("UPDATE auto_trees SET phase = 'finished'");

    const outcome = await allow(world);

    expect(outcome).toMatchObject({ kind: 'refused', code: 'tree_over' });
    expect(closedAsksOf({ world }).map((retired) => retired.agentId)).toContain(
      await childOf(world),
    );
    expect(world.state.ports.childTurns).toHaveLength(1);
  });

  it('leaves the ask of a child that settled without a return to the person', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'add the hook' });
    await autoDelegates({ world, spec: { children: [NOTIFY] } });
    await autoTurnEnds({ world });
    const id = world.state.ports.childTurns[0]?.childAgentId ?? '';
    world.state.ports.openAsks[id] = ['pnpm install'];
    await childTurnEnds({
      world,
      index: 0,
      text: `Added the notify hook.\n<<step-done id="${id}">>`,
    });
    await userSays({ world, id: 'outbox-user-2', text: 'how is it going?' });
    await autoTurnEnds({ world, text: 'The hook waits for your answer.' });

    expect(closedAsksOf({ world })).toEqual([]);
    expect(await allow(world)).toMatchObject({ kind: 'continued' });
  });

  it('tells the Lead the exact command of an ask that was denied, with the job that asked', async () => {
    const world = await blockedChild();
    const id = await childOf(world);
    const [returned] = await listAutoDelegations({
      db: world.state.world.db,
      treeId: world.treeId,
    });
    await userSays({ world, id: 'outbox-user-2', text: 'leave it' });
    world.state.ports.deniedAsks.push({
      runId: 'run-notify-1',
      toolUseId: 'toolu-force-push',
      call: 'git push --force origin ak/notify-hook',
    });
    await autoTurnEndsWithBlock({
      world,
      block: { action: 'release', delegation: returned?.id, reason: 'The user left it.' },
    });

    expect(closedAsksOf({ world }).find((retired) => retired.agentId === id)?.job).toBe(
      'implementer',
    );
    const facts = (
      await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId, kinds: ['refusal'] })
    ).flatMap((row) => (isRefusalPayload(row.payload) ? [row.payload] : []));
    expect(facts.map((fact) => fact.code)).toContain('noted');
    expect(facts.map((fact) => fact.text).join('\n')).toContain(
      'git push --force origin ak/notify-hook',
    );
  });

  it('refuses what no yes can reach as the child stops, and tells the Lead in the same wake', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'open a branch' });
    await autoDelegates({ world, spec: { children: [NOTIFY] } });
    await autoTurnEnds({ world });
    world.state.ports.deniedAsks.push({
      runId: 'run-notify-1',
      toolUseId: 'toolu-fork',
      call: 'query mount fork',
      fact: 'Send a mount block with the project and the branch.',
    });
    await childTurnEnds({ world, index: 0, text: blockedText({ world }) });
    await world.runtime.settled();

    expect(world.state.ports.retiredAsks[0]).toMatchObject({
      agentId: await childOf(world),
      job: 'implementer',
      isHopelessOnly: true,
    });
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('no yes of the user can reach');
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('Send a mount block');
  });

  it('closes the ask of a returned child once the Lead let it go', async () => {
    const world = await blockedChild();
    const id = await childOf(world);
    expect(closedAsksOf({ world }).map((retired) => retired.agentId)).not.toContain(id);
    await world.state.ctx.db.execute(
      'UPDATE auto_delegations SET request_json = json_set(request_json, \'$.released\', json(\'{"runId":"run-lead","reason":"not needed"}\'))',
    );
    await userSays({ world, id: 'outbox-user-2', text: 'go on' });
    await autoTurnEnds({ world, text: 'Skipped it.' });

    expect(closedAsksOf({ world }).map((retired) => retired.agentId)).toContain(id);
  });

  it('wakes the Lead for an undecided return once more, and no further', async () => {
    const world = await blockedChild();
    const wakes = world.state.ports.autoTurns.length;

    await world.runtime.settled();

    expect(wakes).toBe(3);
    expect(world.state.ports.autoTurns).toHaveLength(wakes);
  });

  it('does not count a wake caused by a permission retry as progress', async () => {
    const world = await blockedChild();
    await allow(world);
    await world.runtime.settled();
    const id = world.state.ports.childTurns.at(-1)?.childAgentId ?? '';
    await childTurnEnds({
      world,
      index: world.state.ports.childTurns.length - 1,
      text: `Done what I could.\n<<step-done id="${id}" status="returned" needs="decision">>\nShould I keep the lockfile?`,
    });
    const retry = (
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })
    ).at(-1);
    const before = (await getAutoTree({ db: world.state.world.db, treeId: world.treeId }))
      ?.noProgressStreak;

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'release', delegation: retry?.id, reason: 'The lockfile stays.' },
    });

    const after = (await getAutoTree({ db: world.state.world.db, treeId: world.treeId }))
      ?.noProgressStreak;
    expect(after).toBeGreaterThanOrEqual(before ?? 0);
    expect(after).toBeGreaterThan(0);
  });
});
