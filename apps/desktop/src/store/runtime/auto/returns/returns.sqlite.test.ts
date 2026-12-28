import { describe, expect, it, vi } from 'vitest';
import { AUTO_BLOCK_TEXT, AUTO_TREE_LIMITS } from '@goodboy/core/auto';
import {
  getAutoTree,
  insertAutoOutbox,
  listAutoDelegations,
  listAutoOutbox,
  type AutoDelegation,
} from '@goodboy/db';
import { brandId, type AutoOutboxId } from '@goodboy/types';
import { READY_ROUTING } from '../testing/fakePorts';
import { isAutoDelegationReplaced } from '../../../../features/auto/isAutoDelegationReplaced';
import { applyAutoBlock } from '../applyAutoBlock';
import { deliverNext } from '../deliver';
import { joinReady } from '../join';
import { submitUserMessage } from '../submitUserMessage';
import { secondScheduler } from '../testing/autoWorld';
import { endedTurn } from '../testing/deliveryWorld';
import {
  autoBlockText,
  autoCommand,
  autoDelegates,
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';
import { rebriefCountOf } from './rebriefCountOf';
import { waitingReturnsOf } from './waitingReturnsOf';

const LEDGER = {
  role: 'implementer',
  task: 'add the ledger export',
  reason: 'a code change',
  mount: 'mount-ledger-core',
};

const NOTIFY = {
  role: 'implementer',
  task: 'add the notify hook',
  reason: 'a code change',
  mount: 'mount-notify-relay',
};

const GATED_NOTIFY = { ...NOTIFY, confirm: true };

type ChildTextParams = {
  readonly childAgentId: string;
};

const returnText = ({ childAgentId }: ChildTextParams) =>
  `Added the export without archived rows.\n<<step-done id="${childAgentId}" status="returned" needs="decision">>\nShould archived rows be exported?`;

const DONE_TEXT = ({ childAgentId }: ChildTextParams) =>
  `Added the notify hook.\n<<step-done id="${childAgentId}">>`;

type WorldParams = {
  readonly world: RuntimeWorld;
};

const delegationsOf = ({ world }: WorldParams) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

const treeOf = async ({ world }: WorldParams) => {
  const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
  if (tree === null) {
    throw new Error('a tree was expected');
  }
  return tree;
};

const lastChildIndex = ({ world }: WorldParams) => world.state.ports.childTurns.length - 1;

type ChildReturnsParams = WorldParams & {
  readonly index?: number;
};

const childReturns = async ({ world, index = lastChildIndex({ world }) }: ChildReturnsParams) => {
  const turn = world.state.ports.childTurns[index];
  if (turn === undefined) {
    throw new Error(`no child turn ${index}`);
  }
  await childTurnEnds({ world, index, text: returnText({ childAgentId: turn.childAgentId }) });
  return turn.delegationId;
};

type StartParams = {
  readonly children: ReadonlyArray<unknown>;
};

const startWith = async ({ children }: StartParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });
  await autoDelegates({ world, spec: { children } });
  await autoTurnEnds({ world });
  return world;
};

type DelegationByIdParams = WorldParams & {
  readonly id: string;
};

const delegationById = async ({ world, id }: DelegationByIdParams): Promise<AutoDelegation> => {
  const delegation = (await delegationsOf({ world })).find((row) => row.id === id);
  if (delegation === undefined) {
    throw new Error(`no delegation ${id}`);
  }
  return delegation;
};

const lastAutoText = ({ world }: WorldParams) => world.state.ports.autoTurns.at(-1)?.text ?? '';

type FillParams = WorldParams & {
  readonly count?: number;
  readonly prefix?: string;
};

const dropLimit = ({ world }: WorldParams) =>
  world.state.world.db.execute(`UPDATE auto_trees SET cap_usd = NULL`);

const fillReturnWindow = async ({
  world,
  count = AUTO_TREE_LIMITS.returnsPerTreeWindow - 1,
  prefix = 'return',
}: FillParams) => {
  const nowMs = world.state.world.clock.now();
  for (let index = 0; index < count; index += 1) {
    await insertAutoOutbox({
      db: world.state.world.db,
      outbox: {
        id: brandId<AutoOutboxId>({ value: `earlier-return-${index}` }),
        treeId: world.treeId,
        generation: 1,
        kind: 'results',
        joinKey: `${prefix}:1:earlier-${index}`,
        payload: { kind: 'results', batchId: 'old', results: [], returnOf: `earlier-${index}` },
        nowMs: nowMs - 60_000,
      },
    });
  }
  await world.state.world.db.execute(
    `UPDATE auto_outbox SET state = 'accepted' WHERE id LIKE 'earlier-return-%'`,
  );
};

describe('a returned child reaches Auto at once', () => {
  it('wakes Auto while a sibling still runs, once for each return and never in a loop', async () => {
    const world = await startWith({ children: [LEDGER, NOTIFY] });
    expect(world.state.ports.childTurns).toHaveLength(2);

    const returned = await childReturns({ world, index: 0 });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(lastAutoText({ world })).toContain('WAITING FOR YOUR DECISION');
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);
    expect(lastAutoText({ world })).toContain('it asks: Should archived rows be exported?');
    await autoTurnEnds({ world, text: 'I decide it when the hook is in.' });
    await world.runtime.settled();
    expect(world.state.ports.autoTurns).toHaveLength(2);
    const sibling = world.state.ports.childTurns[1];
    expect((await delegationById({ world, id: sibling?.delegationId ?? '' })).state).toBe(
      'running',
    );
    await childTurnEnds({
      world,
      index: 1,
      text: DONE_TEXT({ childAgentId: sibling?.childAgentId ?? '' }),
    });

    expect(world.state.ports.autoTurns).toHaveLength(3);
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);
    expect(lastAutoText({ world })).toContain('RESULTS FROM YOUR AGENTS');
    expect(world.errors).toEqual([]);
  });

  it('wakes Auto at once on a return when no sibling is running', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    expect(world.state.ports.childTurns).toHaveLength(1);

    const returned = await childReturns({ world, index: 0 });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);
  });

  it('leaves the returned child out of the batch result once the sibling ends', async () => {
    const world = await startWith({ children: [LEDGER, NOTIFY] });
    const returned = await childReturns({ world, index: 0 });
    const sibling = world.state.ports.childTurns[1];
    await childTurnEnds({
      world,
      index: 1,
      text: DONE_TEXT({ childAgentId: sibling?.childAgentId ?? '' }),
    });
    await autoTurnEndsWithBlock({
      world,
      block: { action: 'release', delegation: returned, reason: 'the export can wait' },
    });

    expect(
      await waitingReturnsOf({ db: world.state.world.db, tree: await treeOf({ world }) }),
    ).toEqual([]);
    expect(lastAutoText({ world })).toContain('RESULTS FROM YOUR AGENTS');
  });

  it('drops a return that ends after the generation moved on', async () => {
    const world = await startWith({ children: [LEDGER] });
    await world.state.world.db.execute(
      'UPDATE auto_trees SET generation = generation + 1 WHERE id = ?',
      [world.treeId],
    );

    await childReturns({ world, index: 0 });

    const rows = await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.filter((row) => row.joinKey.startsWith('return:'))).toEqual([]);
    expect(world.state.ports.autoTurns).toHaveLength(1);
  });

  it('lets only the owning window join and deliver the return', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    await world.state.world.db.execute(
      `UPDATE auto_attempts SET state = 'ended', outcome = 'blocked', end_reason = 'needs_decision'
        WHERE delegation_id = ?`,
      [world.state.ports.childTurns[0]?.delegationId ?? ''],
    );
    const other = { ...world.state.ctx, scheduler: secondScheduler({ world: world.state.world }) };

    expect(await joinReady({ ctx: other, treeId: world.treeId })).toEqual({ kind: 'idle' });
    expect(
      await deliverNext({ ctx: other, treeId: world.treeId, onEnded: () => undefined }),
    ).toEqual({ kind: 'idle', reason: 'not_owner' });
  });
});

describe('Auto must decide about every return', () => {
  it('repeats an unanswered return once and counts both turns as without progress', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });

    await autoTurnEnds({ world, text: 'I will look at this later.' });

    expect((await treeOf({ world })).noProgressStreak).toBe(1);
    expect(world.state.ports.autoTurns).toHaveLength(3);
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);
    expect(lastAutoText({ world })).not.toContain('RESULTS FROM YOUR AGENTS');

    await autoTurnEnds({ world, text: 'Still thinking.' });

    const tree = await treeOf({ world });
    expect(tree.noProgressStreak).toBe(2);
    expect(world.state.ports.autoTurns).toHaveLength(3);
    expect(tree.phase).not.toBe('deciding');
  });

  it('release marks the return done with the reason and stops the repeat', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'release', delegation: returned, reason: 'the notify hook covers it' },
    });

    const delegation = await delegationById({ world, id: returned });
    expect(delegation.request['released']).toMatchObject({ reason: 'the notify hook covers it' });
    expect(
      isAutoDelegationReplaced({ delegation, delegations: await delegationsOf({ world }) }),
    ).toBe(true);
    expect((await treeOf({ world })).noProgressStreak).toBe(0);
    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(
      await waitingReturnsOf({ db: world.state.world.db, tree: await treeOf({ world }) }),
    ).toEqual([]);
  });

  it('keeps a return saved while the tree is paused across stop and resume', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    await dropLimit({ world });
    await fillReturnWindow({ world });
    const returned = await childReturns({ world, index: 0 });
    expect((await treeOf({ world })).phase).toBe('blocked');

    expect(await world.runtime.stop(world.treeId)).toMatchObject({ kind: 'stopped' });
    await world.runtime.settled();
    expect(world.state.ports.autoTurns).toHaveLength(1);

    await submitUserMessage({
      ctx: world.runtime.ctx,
      treeId: world.treeId,
      text: 'go on with the export',
    });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(lastAutoText({ world })).toContain('WAITING FOR YOUR DECISION');
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);

    await autoTurnEndsWithBlock({
      world,
      block: { action: 'release', delegation: returned, reason: 'the export can wait' },
    });

    expect((await delegationById({ world, id: returned })).request['released']).toMatchObject({
      reason: 'the export can wait',
    });
    expect(
      await waitingReturnsOf({ db: world.state.world.db, tree: await treeOf({ world }) }),
    ).toEqual([]);
  });

  it('carries a return joined while Stop is saving and shows it after resume', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = world.state.ports.childTurns[0]?.delegationId ?? '';
    const { db } = world.state.world;
    await db.execute(
      `UPDATE auto_attempts SET state = 'ended', outcome = 'blocked', end_reason = 'needs_decision'
        WHERE delegation_id = ?`,
      [returned],
    );
    const runTransaction = db.transaction;
    const transaction = vi.spyOn(db, 'transaction');
    let hasJoined = false;
    transaction.mockImplementation(async ({ statements }) => {
      const isStopRequest = statements.some(
        (statement) => 'abortCode' in statement && statement.abortCode === 'stop_request',
      );
      if (isStopRequest && !hasJoined) {
        hasJoined = true;
        expect(await joinReady({ ctx: world.runtime.ctx, treeId: world.treeId })).toMatchObject({
          kind: 'joined',
        });
      }
      return runTransaction({ statements });
    });

    expect(await world.runtime.stop(world.treeId)).toMatchObject({ kind: 'stopped' });
    transaction.mockRestore();
    await world.runtime.settled();
    expect(hasJoined).toBe(true);

    await submitUserMessage({
      ctx: world.runtime.ctx,
      treeId: world.treeId,
      text: 'go on with the export',
    });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(lastAutoText({ world })).toContain('WAITING FOR YOUR DECISION');
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);
  });

  it('treats a replayed release of the same turn as applied, with no refusal and no new wake', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });
    const turn = world.state.ports.autoTurns.at(-1);
    const block = { action: 'release', delegation: returned, reason: 'the notify hook covers it' };
    const committed = await applyAutoBlock({
      ctx: world.runtime.ctx,
      ended: endedTurn({
        runId: turn?.runId ?? '',
        deliveryId: turn?.deliveryId ?? '',
        generation: turn?.generation ?? 0,
        assistantText: autoBlockText(block),
      }),
    });
    expect(committed).toMatchObject({ kind: 'applied', action: 'release' });

    await autoTurnEndsWithBlock({ world, block });

    expect((await treeOf({ world })).noProgressStreak).toBe(0);
    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it('refuses a second release of the same return', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });
    const first = await autoCommand({
      world,
      verb: 'release',
      args: { delegation: returned, reason: 'not needed' },
    });
    const second = await autoCommand({
      world,
      verb: 'release',
      args: { delegation: returned, reason: 'again' },
    });

    expect(first).toMatchObject({ isOk: true });
    expect(second).toMatchObject({ isOk: false, code: 'not_returned' });
  });

  it('continue with retryOf decides the return and starts the same agent again', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        children: [{ retryOf: returned, reason: 'export archived rows too' }],
      },
    });

    const delegations = await delegationsOf({ world });
    expect(delegations.some((row) => row.retryOf === returned)).toBe(true);
    expect((await treeOf({ world })).noProgressStreak).toBe(0);
    expect(world.state.ports.childTurns).toHaveLength(2);
  });

  it('replaces marks the old delegation decided and stores the link', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });

    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        children: [{ ...LEDGER, role: 'planner', replaces: returned, reason: 'a choice first' }],
      },
    });

    const replacing = (await delegationsOf({ world })).find(
      (row) => row.request['replaces'] === returned,
    );
    expect(replacing?.role).toBe('planner');
    const old = await delegationById({ world, id: returned });
    expect(
      isAutoDelegationReplaced({ delegation: old, delegations: await delegationsOf({ world }) }),
    ).toBe(true);
    expect(
      await waitingReturnsOf({ db: world.state.world.db, tree: await treeOf({ world }) }),
    ).toEqual([]);
  });

  it('brings back a return saved before the upgrade inside a batch result', async () => {
    const world = await startWith({ children: [LEDGER] });
    const returned = await childReturns({ world, index: 0 });
    const { db } = world.state.world;
    const delegation = await delegationById({ world, id: returned });
    const tree = await treeOf({ world });
    await db.execute(`DELETE FROM auto_outbox WHERE tree_id = ? AND kind = 'results'`, [
      world.treeId,
    ]);
    await insertAutoOutbox({
      db,
      outbox: {
        id: brandId<AutoOutboxId>({ value: 'legacy-batch' }),
        treeId: world.treeId,
        generation: tree.generation,
        kind: 'results',
        joinKey: `join:${tree.generation}:${delegation.batchId}`,
        payload: { kind: 'results', batchId: delegation.batchId, results: [delegation.result] },
        nowMs: world.state.world.clock.now(),
      },
    });
    await db.execute(
      `UPDATE auto_outbox SET state = 'accepted', accepted_run_id = 'run-before-upgrade'
        WHERE id = 'legacy-batch'`,
    );

    const waiting = await waitingReturnsOf({ db, tree });
    expect(waiting.map((entry) => entry.result.delegationId)).toEqual([returned]);

    await autoTurnEnds({ world, text: 'Reading the results.' });

    expect(world.state.ports.autoTurns).toHaveLength(3);
    expect(lastAutoText({ world })).toContain('WAITING FOR YOUR DECISION');
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);
    const rows = await listAutoOutbox({ db, treeId: world.treeId, kinds: ['results'] });
    expect(
      rows.filter((row) => row.joinKey === `return:${tree.generation}:${returned}`),
    ).toHaveLength(1);
  });

  it('keeps a return from before the upgrade decided once any role started on its branch', async () => {
    const world = await startWith({ children: [LEDGER] });
    const returned = await childReturns({ world, index: 0 });
    world.state.world.clock.advance({ ms: 1_000 });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        children: [{ ...LEDGER, role: 'planner', reason: 'plan the export first' }],
      },
    });
    const { db } = world.state.world;
    const tree = await treeOf({ world });
    await db.execute(
      `UPDATE auto_delegations SET result_json = json_remove(result_json, '$.returned') WHERE id = ?`,
      [returned],
    );
    const legacy = await delegationById({ world, id: returned });
    await db.execute(`DELETE FROM auto_outbox WHERE tree_id = ? AND kind = 'results'`, [
      world.treeId,
    ]);
    await insertAutoOutbox({
      db,
      outbox: {
        id: brandId<AutoOutboxId>({ value: 'legacy-batch' }),
        treeId: world.treeId,
        generation: tree.generation,
        kind: 'results',
        joinKey: `join:${tree.generation}:${legacy.batchId}`,
        payload: { kind: 'results', batchId: legacy.batchId, results: [legacy.result] },
        nowMs: world.state.world.clock.now(),
      },
    });
    await db.execute(
      `UPDATE auto_outbox SET state = 'accepted', accepted_run_id = 'run-before-upgrade'
        WHERE id = 'legacy-batch'`,
    );

    await autoTurnEnds({ world, text: 'Planning the export.' });
    await joinReady({ ctx: world.runtime.ctx, treeId: world.treeId });

    expect(
      isAutoDelegationReplaced({ delegation: legacy, delegations: await delegationsOf({ world }) }),
    ).toBe(true);
    expect(await waitingReturnsOf({ db, tree })).toEqual([]);
    const rows = await listAutoOutbox({ db, treeId: world.treeId, kinds: ['results'] });
    expect(rows.filter((row) => row.joinKey.includes(returned))).toEqual([]);
    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it('never redelivers a return from before the upgrade that nothing replaced', async () => {
    const world = await startWith({ children: [LEDGER] });
    const returned = await childReturns({ world, index: 0 });
    const { db } = world.state.world;
    const tree = await treeOf({ world });
    await db.execute(
      `UPDATE auto_delegations SET result_json = json_remove(result_json, '$.returned') WHERE id = ?`,
      [returned],
    );
    const legacy = await delegationById({ world, id: returned });
    await db.execute(`DELETE FROM auto_outbox WHERE tree_id = ? AND kind = 'results'`, [
      world.treeId,
    ]);
    await insertAutoOutbox({
      db,
      outbox: {
        id: brandId<AutoOutboxId>({ value: 'legacy-batch' }),
        treeId: world.treeId,
        generation: tree.generation,
        kind: 'results',
        joinKey: `join:${tree.generation}:${legacy.batchId}`,
        payload: { kind: 'results', batchId: legacy.batchId, results: [legacy.result] },
        nowMs: world.state.world.clock.now(),
      },
    });
    await db.execute(
      `UPDATE auto_outbox SET state = 'accepted', accepted_run_id = 'run-before-upgrade'
        WHERE id = 'legacy-batch'`,
    );

    await autoTurnEnds({ world, text: 'Reading the results.' });
    await joinReady({ ctx: world.runtime.ctx, treeId: world.treeId });

    const rows = await listAutoOutbox({ db, treeId: world.treeId, kinds: ['results'] });
    expect(rows.filter((row) => row.joinKey.startsWith('return:'))).toEqual([]);
    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it('repeats a return whose proposal the user declined, so the tree never ends with it waiting', async () => {
    const world = await startWith({ children: [LEDGER] });
    const returned = await childReturns({ world, index: 0 });
    const proposed = await autoCommand({
      world,
      verb: 'propose',
      args: {
        'request-id': 'ask-before-continuing',
        spec: JSON.stringify({ primary: { retryOf: returned, reason: 'the user picks' } }),
      },
    });
    expect(proposed).toMatchObject({ isOk: true });
    await autoTurnEnds({ world, text: 'Asked the user.' });
    const proposal = (await delegationsOf({ world })).find((row) => row.retryOf === returned);
    if (proposal === undefined) {
      throw new Error('a proposal was expected');
    }

    expect(await world.runtime.confirm({ delegationId: proposal.id, decision: 'decline' })).toBe(
      'declined',
    );
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();
    const turns = world.state.ports.autoTurns.length;
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);

    await autoTurnEnds({ world, text: 'Noted.' });

    const tree = await treeOf({ world });
    expect(tree.phase).not.toBe('done');
    expect(tree.noProgressStreak).toBe(1);
    expect(world.state.ports.autoTurns).toHaveLength(turns + 1);
    expect(lastAutoText({ world })).toContain(`delegation ${returned}, came back once`);
  });
});

describe('the caps on returns', () => {
  it('closes a delegation on its third return: continue is refused with return_limit', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    for (let round = 0; round < AUTO_TREE_LIMITS.returnsPerDelegation; round += 1) {
      await autoTurnEndsWithBlock({
        world,
        block: {
          action: 'delegate',
          requestId: `continue-${round}`,
          children: [{ retryOf: returned, reason: 'go on' }],
        },
      });
      returned = await childReturns({ world });
    }

    expect(lastAutoText({ world })).toContain('came back 3 times');
    expect(lastAutoText({ world })).toContain('so it cannot be continued');
    const refused = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'continue-again',
        spec: JSON.stringify({ children: [{ retryOf: returned, reason: 'once more' }] }),
      },
    });
    expect(refused).toMatchObject({ isOk: false, code: 'return_limit' });
  });

  it('still takes a person message as a continue on a return Auto released', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });
    await autoTurnEndsWithBlock({
      world,
      block: { action: 'release', delegation: returned, reason: 'the notify hook covers it' },
    });
    const original = await delegationById({ world, id: returned });

    const outcome = await world.runtime.continueChild({
      childAgentId: original.childAgentId,
      text: 'Export the archived rows too.',
      from: 'user',
    });

    expect(outcome).toMatchObject({ kind: 'continued' });
    const continued = (await delegationsOf({ world })).find((row) => row.retryOf === returned);
    expect(continued).toMatchObject({ childAgentId: original.childAgentId });
  });

  it('still takes a person message as a continue on a return capped at three', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    for (let round = 0; round < AUTO_TREE_LIMITS.returnsPerDelegation; round += 1) {
      await autoTurnEndsWithBlock({
        world,
        block: {
          action: 'delegate',
          requestId: `continue-${round}`,
          children: [{ retryOf: returned, reason: 'go on' }],
        },
      });
      returned = await childReturns({ world });
    }
    const original = await delegationById({ world, id: returned });

    const outcome = await world.runtime.continueChild({
      childAgentId: original.childAgentId,
      text: 'Export the archived rows too.',
      from: 'user',
    });

    expect(outcome).toMatchObject({ kind: 'continued' });
    const continued = (await delegationsOf({ world })).find((row) => row.retryOf === returned);
    expect(continued).toMatchObject({ childAgentId: original.childAgentId });
  });

  it('refuses the fourth re-brief along the replaces chain with task_rebrief_limit', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    for (let round = 0; round < AUTO_TREE_LIMITS.rebriefsPerTask; round += 1) {
      await autoTurnEndsWithBlock({
        world,
        block: {
          action: 'delegate',
          requestId: `replace-${round}`,
          children: [
            {
              ...LEDGER,
              task: `${LEDGER.task}, brief ${round}`,
              replaces: returned,
              reason: `brief ${round}`,
            },
          ],
        },
      });
      returned = await childReturns({ world });
    }

    expect(lastAutoText({ world })).toContain('handed to a new agent 3 times already');
    const refused = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'replace-again',
        spec: JSON.stringify({ children: [{ ...LEDGER, replaces: returned, reason: 'again' }] }),
      },
    });
    expect(refused).toMatchObject({ isOk: false, code: 'task_rebrief_limit' });
  });

  it('splits a return between two children of one block and counts it as one re-brief', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });

    const split = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'replace-split',
        spec: JSON.stringify({
          children: [
            { ...LEDGER, replaces: returned, reason: 'the export' },
            { ...LEDGER, role: 'planner', replaces: returned, reason: 'the archive choice' },
          ],
        }),
      },
    });

    expect(split).toMatchObject({ isOk: true });
    const delegations = await delegationsOf({ world });
    const halves = delegations.filter((row) => row.request['replaces'] === returned);
    expect(halves).toHaveLength(2);
    expect(
      rebriefCountOf({ delegation: await delegationById({ world, id: returned }), delegations }),
    ).toBe(1);
  });

  it('refuses a retryOf that names the common ancestor of a split and lists the descendants', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });
    await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'replace-split-again',
        spec: JSON.stringify({
          children: [
            { ...LEDGER, replaces: returned, reason: 'the export' },
            { ...LEDGER, role: 'planner', replaces: returned, reason: 'the archive choice' },
          ],
        }),
      },
    });
    const halves = (await delegationsOf({ world })).filter(
      (row) => row.request['replaces'] === returned,
    );

    const refused = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'continue-the-split',
        spec: JSON.stringify({ children: [{ retryOf: returned, reason: 'go on' }] }),
      },
    });

    expect(refused).toMatchObject({ isOk: false, code: 'retry_unavailable' });
    for (const half of halves) {
      expect(JSON.stringify(refused)).toContain(half.id);
    }
    expect((await delegationsOf({ world })).filter((row) => row.retryOf === returned)).toHaveLength(
      0,
    );
  });

  it('does not count a retry that failed to resolve against a later retry of the same agent in the block', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });
    world.state.ports.setRouting((request) =>
      request.fields.model === 'no-such-model'
        ? { kind: 'blocked', code: 'no_provider', message: 'that model cannot run' }
        : READY_ROUTING,
    );

    const outcome = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'continue-after-a-bad-model',
        spec: JSON.stringify({
          children: [
            {
              retryOf: returned,
              reason: 'try a model',
              provider: 'anthropic',
              model: 'no-such-model',
            },
            { retryOf: returned, reason: 'go on' },
          ],
        }),
      },
    });

    expect(JSON.stringify(outcome)).not.toContain('already being retried');
    expect((await delegationsOf({ world })).filter((row) => row.retryOf === returned)).toHaveLength(
      1,
    );
  });

  it('continues the return once and reports the second child of one block that continues the same return', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const returned = await childReturns({ world, index: 0 });
    const before = (await delegationsOf({ world })).length;

    const twice = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'continue-twice',
        spec: JSON.stringify({
          children: [
            { retryOf: returned, reason: 'first' },
            { retryOf: returned, reason: 'second' },
          ],
        }),
      },
    });

    expect(twice).toMatchObject({
      isOk: true,
      data: { notStarted: [{ slot: 1, code: 'retry_unavailable' }] },
    });
    expect(await delegationsOf({ world })).toHaveLength(before + 1);
  });

  it('continues the latest agent of the task when a retryOf names a return already continued', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const original = await childReturns({ world, index: 0 });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'continue-original',
        children: [{ retryOf: original, reason: 'go on' }],
      },
    });
    const latest = await childReturns({ world });

    const again = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'continue-original-again',
        spec: JSON.stringify({ children: [{ retryOf: original, reason: 'once more' }] }),
      },
    });

    expect(again).toMatchObject({ isOk: true });
    expect(JSON.stringify(again)).toContain(`its latest agent ${latest} was continued`);
    expect((await delegationsOf({ world })).filter((row) => row.retryOf === original)).toHaveLength(
      1,
    );
    expect((await delegationsOf({ world })).filter((row) => row.retryOf === latest)).toHaveLength(
      1,
    );
  });

  it('refuses a replace that names a return already replaced', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    const original = await childReturns({ world, index: 0 });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'replace-original',
        children: [{ ...LEDGER, replaces: original, reason: 'brief 0' }],
      },
    });
    const turn = world.state.ports.childTurns.at(-1);
    await childTurnEnds({
      world,
      index: lastChildIndex({ world }),
      text: DONE_TEXT({ childAgentId: turn?.childAgentId ?? '' }),
    });

    const refused = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'replace-original-again',
        spec: JSON.stringify({ children: [{ ...LEDGER, replaces: original, reason: 'again' }] }),
      },
    });

    expect(refused).toMatchObject({ isOk: false, code: 'retry_unavailable' });
    expect(
      (await delegationsOf({ world })).filter((row) => row.request['replaces'] === original),
    ).toHaveLength(1);
  });

  it('lets the same brief run on another project after two short runs on the first', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'relaunch-ledger',
        children: [{ ...LEDGER, replaces: returned, reason: 'again' }],
      },
    });
    returned = await childReturns({ world });

    const elsewhere = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'relaunch-notify',
        spec: JSON.stringify({
          children: [
            { ...LEDGER, mount: NOTIFY.mount, replaces: returned, reason: 'other project' },
          ],
        }),
      },
    });
    expect(elsewhere).toMatchObject({ isOk: true });
  });

  it('never counts earlier continues toward a blind relaunch', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    for (let round = 0; round < 2; round += 1) {
      await autoTurnEndsWithBlock({
        world,
        block: {
          action: 'delegate',
          requestId: `continue-same-${round}`,
          children: [{ retryOf: returned, task: LEDGER.task, reason: 'go on' }],
        },
      });
      returned = await childReturns({ world });
    }

    const fresh = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'fresh-after-continues',
        spec: JSON.stringify({ children: [{ ...LEDGER, replaces: returned, reason: 'fresh' }] }),
      },
    });
    expect(fresh).toMatchObject({ isOk: true });
  });

  it('starts a second blind relaunch of the same role on the same brief and says why it will end the same way', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'relaunch-1',
        children: [{ ...LEDGER, replaces: returned, reason: 'again' }],
      },
    });
    returned = await childReturns({ world });

    const refused = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'relaunch-2',
        spec: JSON.stringify({ children: [{ ...LEDGER, replaces: returned, reason: 'again' }] }),
      },
    });
    expect(refused).toMatchObject({ isOk: true });
    expect(JSON.stringify(refused)).toContain(
      'the implementer role already ran this same brief 2 times',
    );
  });

  it('says nothing when the relaunch changes the brief', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'relaunch-1',
        children: [{ ...LEDGER, replaces: returned, reason: 'again' }],
      },
    });
    returned = await childReturns({ world });

    const changed = await autoCommand({
      world,
      verb: 'delegate',
      args: {
        'request-id': 'relaunch-3',
        spec: JSON.stringify({
          children: [
            {
              ...LEDGER,
              task: `${LEDGER.task} behind a flag`,
              replaces: returned,
              reason: 'a new brief',
            },
          ],
        }),
      },
    });
    expect(changed).toMatchObject({ isOk: true });
    expect(JSON.stringify(changed)).not.toContain('same brief');
  });

  it('lets a propose block that names a capped return ask the user, and decides the return', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    let returned = await childReturns({ world, index: 0 });
    for (let round = 0; round < AUTO_TREE_LIMITS.rebriefsPerTask; round += 1) {
      await autoTurnEndsWithBlock({
        world,
        block: {
          action: 'delegate',
          requestId: `replace-capped-${round}`,
          children: [
            {
              ...LEDGER,
              task: `${LEDGER.task}, brief ${round}`,
              replaces: returned,
              reason: `brief ${round}`,
            },
          ],
        },
      });
      returned = await childReturns({ world });
    }

    const proposed = await autoCommand({
      world,
      verb: 'propose',
      args: {
        'request-id': 'ask-the-user',
        spec: JSON.stringify({
          primary: { ...LEDGER, replaces: returned, reason: 'the user picks the way' },
        }),
      },
    });

    expect(proposed).toMatchObject({ isOk: true });
    const proposal = (await delegationsOf({ world })).find(
      (row) => row.request['replaces'] === returned,
    );
    expect(proposal?.state).toBe('awaiting_confirm');
    expect(
      await waitingReturnsOf({ db: world.state.world.db, tree: await treeOf({ world }) }),
    ).toEqual([]);
  });

  it('pauses a run that has a limit on the sixth return in 30 minutes too', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    await fillReturnWindow({ world, count: AUTO_TREE_LIMITS.returnsPerTreeWindow });

    await childReturns({ world, index: 0 });

    const tree = await treeOf({ world });
    expect(tree.phase).toBe('blocked');
    expect(tree.blockedReason).toBe(AUTO_BLOCK_TEXT.limit_returns);
    expect(world.state.ports.autoTurns).toHaveLength(1);
  });

  it('counts the repeats of undecided returns toward the same window', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    await fillReturnWindow({ world, prefix: 'undecided' });

    await childReturns({ world, index: 0 });

    expect((await treeOf({ world })).blockedReason).toBe(AUTO_BLOCK_TEXT.limit_returns);
  });

  it('pauses a run with no limit on the sixth return in 30 minutes and Retry delivers it', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    await dropLimit({ world });
    await fillReturnWindow({ world });

    await childReturns({ world, index: 0 });

    const tree = await treeOf({ world });
    expect(tree.phase).toBe('blocked');
    expect(tree.blockedReason).toBe(AUTO_BLOCK_TEXT.limit_returns);
    expect(world.state.ports.autoTurns).toHaveLength(1);

    expect(await world.runtime.retry(world.treeId)).toMatchObject({ kind: 'retried' });
    await world.runtime.settled();

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(lastAutoText({ world })).toContain('WAITING FOR YOUR DECISION');
  });

  it('moves a spend pause to the returns pause when the limit is removed, and Retry delivers it', async () => {
    const world = await startWith({ children: [LEDGER, GATED_NOTIFY] });
    await fillReturnWindow({ world });
    await world.state.world.db.execute(`UPDATE auto_trees SET cap_usd = 0.0001`);

    await childReturns({ world, index: 0 });
    expect(await treeOf({ world })).toMatchObject({
      phase: 'blocked',
      blockedReason: AUTO_BLOCK_TEXT.budget,
    });

    await dropLimit({ world });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    const tree = await treeOf({ world });
    expect(tree.phase).toBe('blocked');
    expect(tree.blockedReason).toBe(AUTO_BLOCK_TEXT.limit_returns);
    expect(world.state.ports.autoTurns).toHaveLength(1);

    expect(await world.runtime.retry(world.treeId)).toMatchObject({ kind: 'retried' });
    await world.runtime.settled();

    expect(world.state.ports.autoTurns).toHaveLength(2);
  });
});
