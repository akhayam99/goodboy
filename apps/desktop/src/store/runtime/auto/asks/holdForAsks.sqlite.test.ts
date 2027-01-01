import { describe, expect, it } from 'vitest';
import { AUTO_TREE_LIMITS } from '@goodboy/core/auto';
import { getAutoTree, listAutoDelegations, listAutoOutbox } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import type { RoutingOutcome } from '../ports';
import { continueChild } from '../talk/continueChild';
import { secondScheduler } from '../testing/autoWorld';
import {
  autoCommand,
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
const LEDGER = {
  role: 'scout',
  task: 'map the ledger export',
  reason: 'orientation',
  mount: 'mount-ledger-core',
};
const INSTALL = 'pnpm install';
const CODEX: RoutingOutcome = {
  kind: 'ready',
  provider: 'codex',
  model: 'standard-model',
  effort: 'medium',
  reason: 'a standard change fits a mid tier model',
  proposal: 'none',
  weight: 'standard',
  effortAsked: null,
};
const GRANT = `Bash(${INSTALL})`;

type WorldParams = {
  readonly world: RuntimeWorld;
};

type ChildParams = WorldParams & {
  readonly index?: number;
};

const childIdOf = ({ world, index = 0 }: ChildParams): string => {
  const turn = world.state.ports.childTurns[index];
  if (turn === undefined) {
    throw new Error(`no child turn ${index}`);
  }
  return turn.childAgentId;
};

const returnedText = ({ world, index }: ChildParams): string =>
  `Could not install.\n<<step-done id="${childIdOf({ world, index })}" status="returned" needs="shell">>\nI need to run ${INSTALL}.`;

const startedWith = async (children: ReadonlyArray<unknown>): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 40 });
  await userSays({ world, id: 'outbox-user-1', text: 'reinstall the dependencies' });
  await autoDelegates({ world, spec: { children } });
  await autoTurnEnds({ world });
  return world;
};

const opensAsk = ({ world }: WorldParams): void => {
  world.state.ports.openAsks[childIdOf({ world })] = [INSTALL];
};

const askingWorld = async (): Promise<RuntimeWorld> => {
  const world = await startedWith([NOTIFY]);
  opensAsk({ world });
  await childTurnEnds({ world, index: 0, text: returnedText({ world }) });
  return world;
};

const answerOf = ({ world }: WorldParams) => ({
  childAgentId: world.state.ports.childTurns[0]?.childAgentId ?? '',
  text: 'Permission granted. Continue.',
  from: 'user' as const,
  permissionOnceAllows: [GRANT],
  isPermissionAnswer: true,
  settleWaitMs: 200,
});

type AllowParams = WorldParams & {
  readonly grants?: ReadonlyArray<string>;
};

const allow = async ({ world, grants = [GRANT] }: AllowParams) => {
  const { childAgentId, ...answer } = answerOf({ world });
  const [asked] = await delegationsOf({ world });
  if (asked === undefined) {
    throw new Error(`no delegation for ${childAgentId}`);
  }
  const outcome = await world.runtime.continueChild({
    ...answer,
    permissionOnceAllows: grants,
    childAgentId: asked.childAgentId,
  });
  await world.runtime.settled();
  return outcome;
};

const delegationsOf = ({ world }: WorldParams) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const phaseOf = async ({ world }: WorldParams) =>
  (await getAutoTree({ db: world.state.world.db, treeId: world.treeId }))?.phase;

describe('the Lead while an agent waits for a permission', () => {
  it('waits, and never hears the return the answer made old', async () => {
    const world = await askingWorld();

    expect(world.state.ports.autoTurns).toHaveLength(1);
    expect(await phaseOf({ world })).toBe('waiting');

    expect(await allow({ world })).toMatchObject({ kind: 'continued' });
    delete world.state.ports.openAsks[childIdOf({ world })];
    await childTurnEnds({
      world,
      index: 1,
      text: `Installed.\n<<step-done id="${childIdOf({ world })}">>`,
    });

    expect(world.state.ports.childTurns[1]?.permissionOnceAllows).toEqual([GRANT]);
    const rows = await listAutoOutbox({
      db: world.state.world.db,
      treeId: world.treeId,
      kinds: ['results'],
    });
    expect(rows.map((row) => [row.state, row.droppedReason])).toContainEqual([
      'dropped',
      'ask_answered',
    ]);
  });

  it('hears the return once the request is closed without an answer', async () => {
    const world = await askingWorld();
    delete world.state.ports.openAsks[childIdOf({ world })];

    await world.runtime.drive(world.treeId);

    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(INSTALL);
    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it('keeps the results of the other agents of the step until the answer', async () => {
    const world = await startedWith([NOTIFY, LEDGER]);
    opensAsk({ world });
    await childTurnEnds({ world, index: 0, text: returnedText({ world }) });
    await childTurnEnds({
      world,
      index: 1,
      text: `Mapped.\n<<step-done id="${childIdOf({ world, index: 1 })}">>`,
    });

    expect(world.state.ports.autoTurns).toHaveLength(1);
    expect(await phaseOf({ world })).toBe('waiting');
  });

  it('is told about the request with a message of the user, and cannot continue or finish', async () => {
    const world = await askingWorld();
    await userSays({ world, id: 'outbox-user-2', text: 'how is it going?' });
    const [asked] = await delegationsOf({ world });

    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(
      `waiting for the user to allow or refuse \`${INSTALL}\``,
    );
    expect(world.state.ports.autoTurns.at(-1)?.text).not.toContain('WAITING FOR YOUR DECISION');
    const refused = { isOk: false };
    expect(
      await autoDelegates({
        world,
        requestId: 'request-2',
        spec: { children: [{ retryOf: asked?.id, reason: 'again', task: 'try again' }] },
      }),
    ).toMatchObject(refused);
    expect(
      await autoDelegates({
        world,
        requestId: 'request-3',
        spec: { children: [{ ...NOTIFY, replaces: asked?.id }] },
      }),
    ).toMatchObject(refused);
    expect(
      await autoCommand({ world, verb: 'finish', args: { summary: 'All done.' } }),
    ).toMatchObject(refused);

    await autoTurnEnds({ world, text: 'It waits for your answer.' });

    expect(await phaseOf({ world })).toBe('waiting');
    expect(await delegationsOf({ world })).toHaveLength(1);
    expect(world.state.ports.retiredAsks.every((retired) => retired.isHopelessOnly === true)).toBe(
      true,
    );
  });

  it('closes the request when the Lead lets the task go on the word of the user', async () => {
    const world = await askingWorld();
    await userSays({ world, id: 'outbox-user-2', text: 'drop it' });
    const [asked] = await delegationsOf({ world });
    world.state.ports.deniedAsks.push({
      runId: 'run-notify-1',
      toolUseId: 'toolu-install',
      call: INSTALL,
    });

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'release', delegation: asked?.id, reason: 'The user dropped it.' },
    });

    expect(world.state.ports.retiredAsks.at(-1)).toMatchObject({
      agentId: childIdOf({ world }),
      job: 'implementer',
    });
  });

  it('does not ask the agent for a closing line, move it or pause it while it waits', async () => {
    const texts = [
      { text: 'I stopped at the install.' },
      {
        text: 'I need a choice.\n<<ctx-question blocking="true">>Which lockfile?<</ctx-question>>',
      },
    ];
    for (const ending of texts) {
      const world = await startedWith([NOTIFY]);
      opensAsk({ world });
      await childTurnEnds({ world, index: 0, ...ending });

      expect(world.state.ports.childTurns).toHaveLength(1);
      expect(world.state.ports.autoTurns).toHaveLength(1);
      expect(await phaseOf({ world })).toBe('waiting');
      expect(await allow({ world })).toMatchObject({ kind: 'continued' });
    }
  });

  it('moves to another provider when the run failed, and closes the request', async () => {
    const world = await startedWith([NOTIFY]);
    opensAsk({ world });
    world.state.ports.setRouting(CODEX);
    await childTurnEnds({
      world,
      index: 0,
      text: 'I stopped.',
      overrides: { exit: 'error', providerFailure: 'rate_limit' },
    });

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(world.state.ports.childTurns[1]?.routedModel?.provider).toBe('codex');
    expect(world.state.ports.openAsks).toEqual({});
  });

  it.each([{ exit: 'error' as const }, { exit: 'cancelled' as const }])(
    'gives the return to the Lead when the run ended with $exit',
    async (overrides) => {
      const world = await startedWith([NOTIFY]);
      opensAsk({ world });
      await childTurnEnds({ world, index: 0, text: 'I stopped.', overrides });

      expect(world.state.ports.childTurns).toHaveLength(1);
      expect(world.state.ports.autoTurns).toHaveLength(2);
      expect(world.state.ports.openAsks).toEqual({});
    },
  );

  it('takes every answer of the person, however often the agent asked before', async () => {
    const world = await askingWorld();
    const rounds = AUTO_TREE_LIMITS.returnsPerDelegation + 2;
    for (let round = 1; round <= rounds; round += 1) {
      expect(await allow({ world })).toMatchObject({ kind: 'continued' });
      await childTurnEnds({ world, index: round, text: returnedText({ world }) });
    }

    expect(world.state.ports.childTurns).toHaveLength(rounds + 1);
    expect(world.state.ports.autoTurns).toHaveLength(1);
  });

  it('takes the answer while the Lead is blocked, and unblocks it', async () => {
    const world = await askingWorld();
    await world.state.ctx.db.execute(
      "UPDATE auto_trees SET phase = 'blocked', blocked_reason = 'No agent could start'",
    );

    expect(await allow({ world })).toMatchObject({ kind: 'continued' });
    expect(await phaseOf({ world })).not.toBe('blocked');
    expect(world.state.ports.childTurns).toHaveLength(2);
  });

  it('closes the request when the folder of the agent is gone for good', async () => {
    const world = await askingWorld();
    world.state.ports.setMounts([]);

    expect(await allow({ world })).toMatchObject({
      kind: 'refused',
      code: 'mount_missing',
      message: expect.stringContaining('this request is closed'),
    });
    await world.runtime.drive(world.treeId);

    expect(world.state.ports.openAsks).toEqual({});
    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it('keeps a yes open while the folder can come back, and lets a no go through', async () => {
    const world = await askingWorld();
    world.state.ports.setMounts(
      (await world.state.ports.loadMounts({ sessionId: AUTO_SEED_SESSION })).map((mount) => ({
        ...mount,
        diskState: 'missing' as const,
      })),
    );
    world.state.ports.setAttachMountOutcome({ kind: 'failed', error: 'the disk is not connected' });

    const yes = await allow({ world });
    expect(yes).toMatchObject({ kind: 'refused', restore: { mountId: NOTIFY.mount } });
    await world.runtime.drive(world.treeId);
    expect(world.state.ports.autoTurns).toHaveLength(1);

    const no = await allow({ world, grants: [] });
    expect(no).toMatchObject({ kind: 'refused', code: 'mount_missing' });
    expect(no).not.toHaveProperty('restore');
    await world.runtime.drive(world.treeId);

    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it('leaves a blocked Lead blocked when the request is already closed', async () => {
    const world = await askingWorld();
    await world.state.ctx.db.execute(
      'UPDATE auto_delegations SET request_json = json_set(request_json, \'$.released\', json(\'{"runId":"run-lead","reason":"not needed"}\'))',
    );
    await world.state.ctx.db.execute(
      "UPDATE auto_trees SET phase = 'blocked', blocked_reason = 'No agent could start'",
    );

    expect(await allow({ world })).toMatchObject({ kind: 'refused', code: 'superseded' });
    expect(await phaseOf({ world })).toBe('blocked');
  });

  it('takes the answer from a second window, and the owner starts the agent', async () => {
    const world = await askingWorld();
    const [asked] = await delegationsOf({ world });
    if (asked === undefined) {
      throw new Error('a delegation was expected');
    }

    const outcome = await continueChild({
      ...answerOf({ world }),
      ctx: { ...world.state.ctx, scheduler: secondScheduler({ world: world.state.world }) },
      childAgentId: asked.childAgentId,
      sleep: async () => undefined,
    });
    expect(outcome).toMatchObject({ kind: 'continued' });
    expect(world.state.ports.childTurns).toHaveLength(1);

    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns[1]?.permissionOnceAllows).toEqual([GRANT]);
  });
});
