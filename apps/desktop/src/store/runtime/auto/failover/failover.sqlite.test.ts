// @vitest-environment node
import { describe, expect, it } from 'vitest';
import type { ProviderFailureClass } from '@goodboy/core/providers';
import { listAutoAttemptsOfDelegation, listAutoDelegations } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import type { RoutingOutcome } from '../ports';
import {
  autoAnswers,
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const IMPLEMENTER = {
  role: 'implementer',
  task: 'add the export',
  reason: 'a code change',
  mount: 'mount-ledger-core',
};

const ready = (provider: string, source?: 'pin'): RoutingOutcome => ({
  kind: 'ready',
  provider,
  model: 'standard-model',
  effort: 'medium',
  reason: 'a standard change fits a mid tier model',
  proposal: 'none',
  weight: 'standard',
  effortAsked: null,
  ...(source === undefined ? {} : { source }),
});

const NONE: RoutingOutcome = {
  kind: 'blocked',
  code: 'no_provider',
  message: 'No provider can take this work.',
};

const PARTIAL = 'Added the export to ledger-core, the tests are still to write.';

type StartParams = {
  readonly routing?: RoutingOutcome;
};

const startWith = async ({ routing = ready('anthropic') }: StartParams = {}) => {
  const world = await makeRuntimeWorld();
  world.state.ports.setRouting(routing);
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  await autoDelegates({ world, spec: { children: [IMPLEMENTER] } });
  await autoTurnEnds({ world });
  return world;
};

const turnOf = (world: RuntimeWorld, index: number) => {
  const turn = world.state.ports.childTurns[index];
  if (turn === undefined) {
    throw new Error(`child turn ${index} was expected`);
  }
  return turn;
};

const delegationOf = async (world: RuntimeWorld) => {
  const [delegation] = await listAutoDelegations({
    db: world.state.world.db,
    treeId: world.treeId,
  });
  if (delegation === undefined) {
    throw new Error('a delegation was expected');
  }
  return delegation;
};

const attemptsOf = async (world: RuntimeWorld) =>
  listAutoAttemptsOfDelegation({
    db: world.state.world.db,
    delegationId: (await delegationOf(world)).id,
  });

type FailParams = {
  readonly world: RuntimeWorld;
  readonly index: number;
  readonly failure?: ProviderFailureClass;
  readonly text?: string;
};

type RefusalParams = {
  readonly world: RuntimeWorld;
  readonly index: number;
};

const modelRefused = ({ world, index }: RefusalParams) =>
  childTurnEnds({
    world,
    index,
    text: PARTIAL,
    overrides: { exit: 'error', failure: 'model_not_available' },
  });

const providerFails = ({ world, index, failure, text = PARTIAL }: FailParams) =>
  childTurnEnds({
    world,
    index,
    text,
    overrides: { exit: 'error', ...(failure === undefined ? {} : { providerFailure: failure }) },
  });

describe('a helper whose provider stops', () => {
  it.each(['authentication', 'usage_limit', 'rate_limit', 'unreachable'] as const)(
    'moves to another provider on %s and keeps the Lead asleep',
    async (failure) => {
      const world = await startWith();
      world.state.ports.setRouting(ready('codex'));

      await providerFails({ world, index: 0, failure });

      const first = turnOf(world, 0);
      const second = turnOf(world, 1);
      expect(second).toMatchObject({
        childAgentId: first.childAgentId,
        delegationId: first.delegationId,
        routedModel: { provider: 'codex', model: 'standard-model' },
      });
      expect(second.attemptId).not.toBe(first.attemptId);
      expect(world.state.ports.providerFailures).toEqual([{ provider: 'anthropic', failure }]);
      expect(await delegationOf(world)).toMatchObject({ state: 'running', outcome: null });
      expect(world.state.ports.autoTurns).toHaveLength(1);
      expect(world.state.ports.signInAsks).toEqual([]);
      expect(world.errors).toEqual([]);
    },
  );

  it('moves the agent row in the same write as the delegation and tells the store', async () => {
    const world = await startWith();
    const { childAgentId } = await delegationOf(world);
    const { db } = world.state.world;
    await db.execute(
      `INSERT INTO agents (id, session_id, name, ordinal, status, provider_override, model_override)
        VALUES (?, ?, 'Implementer', 9, 'running', 'anthropic', 'first-model')`,
      [childAgentId, AUTO_SEED_SESSION],
    );
    world.state.ports.setRouting(ready('codex'));

    await providerFails({ world, index: 0, failure: 'authentication' });

    const rows = await db.select(
      'SELECT provider_override, model_override, effort FROM agents WHERE id = ?',
      [childAgentId],
    );
    expect(rows).toEqual([
      { provider_override: 'codex', model_override: 'standard-model', effort: 'medium' },
    ]);
    expect(world.state.ports.agentMoves).toMatchObject([
      { delegation: { childAgentId, routing: { provider: 'codex', model: 'standard-model' } } },
    ]);
  });

  it('asks the router for the same weight and leaves out the provider that stopped', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));

    await providerFails({ world, index: 0, failure: 'authentication' });

    const request = world.state.ports.routingRequests.at(-1);
    expect(request?.failedStarts).toEqual(['anthropic']);
    expect(request?.fields.difficulty).toBe('standard');
    expect(request?.fields.provider).toBeUndefined();
  });

  it('carries the worktree and what was produced into the next kickoff', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));

    await providerFails({ world, index: 0, failure: 'usage_limit' });

    const second = turnOf(world, 1);
    expect(second.mountTarget).toEqual(turnOf(world, 0).mountTarget);
    expect(second.text).toContain('it ran out of quota');
    expect(second.text).toContain('add the export');
    expect(second.text).toContain(PARTIAL);
    expect(second.text).toContain('do not start over');
  });

  it('tells the Lead in one line when the delegation settles', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));
    await providerFails({ world, index: 0, failure: 'authentication' });

    await childTurnEnds({
      world,
      index: 1,
      text: `All checks pass.\n<<step-done id="${turnOf(world, 0).childAgentId}">>`,
    });

    expect(await delegationOf(world)).toMatchObject({ outcome: 'completed' });
    expect(world.state.ports.autoTurns[1]?.text).toContain(
      'moved Implementer from Claude to Codex: signed out',
    );
    expect(world.errors).toEqual([]);
  });

  it('does not move on a work failure', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));

    await providerFails({ world, index: 0 });

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.state.ports.providerFailures).toEqual([]);
    expect(await delegationOf(world)).toMatchObject({ outcome: 'failed' });
  });

  it('does not move when the child only needs a closing line', async () => {
    const world = await startWith();

    await childTurnEnds({ world, index: 0, text: PARTIAL });

    expect(world.state.ports.providerFailures).toEqual([]);
    expect((await attemptsOf(world)).some((a) => a.endReason === 'provider_failover')).toBe(false);
  });

  it('asks the user once, and does not move, when the routing is pinned', async () => {
    const world = await startWith({ routing: ready('anthropic', 'pin') });
    world.state.ports.setRouting(ready('codex'));

    await providerFails({ world, index: 0, failure: 'authentication' });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.state.ports.signInAsks).toHaveLength(1);
    expect(world.state.ports.signInAsks[0]).toMatchObject({ provider: 'anthropic' });
    expect(world.state.ports.signInAsks[0]?.title).toContain('Claude');
    expect(await delegationOf(world)).toMatchObject({ outcome: null });
  });

  it('resumes a pinned helper on its own provider when the sign-in or the reset probe flips health', async () => {
    const world = await startWith({ routing: ready('anthropic', 'pin') });
    world.state.ports.setProviderAvailability({ provider: 'anthropic', state: 'signed-out' });
    await providerFails({ world, index: 0, failure: 'authentication' });
    expect(world.state.ports.childTurns).toHaveLength(1);

    world.state.ports.setProviderAvailability({ provider: 'anthropic', state: 'available' });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(turnOf(world, 1).routedModel?.provider).toBe('anthropic');
    expect(turnOf(world, 1).text).toContain(PARTIAL);
    expect(world.state.ports.signInAsks).toHaveLength(1);
  });

  it('asks the user once when no other provider can take the work, then goes on when health flips', async () => {
    const world = await startWith();
    world.state.ports.setRouting(NONE);
    world.state.ports.setProviderAvailability({ provider: 'anthropic', state: 'signed-out' });

    await providerFails({ world, index: 0, failure: 'authentication' });
    await world.runtime.drive(world.treeId);
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.state.ports.signInAsks).toHaveLength(1);
    expect(world.state.ports.signInAsks[0]?.body).toContain('Sign in to Claude');
    await world.runtime.drive(world.treeId);
    await world.runtime.drive(world.treeId);
    expect(world.state.ports.childTurns).toHaveLength(1);

    world.state.ports.setProviderAvailability({ provider: 'anthropic', state: 'available' });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(turnOf(world, 1).routedModel?.provider).toBe('anthropic');
    expect(world.state.ports.signInAsks).toHaveLength(1);
    expect(world.errors).toEqual([]);
  });

  it('resumes a held helper on a different equivalent provider as soon as one can take it', async () => {
    const world = await startWith();
    world.state.ports.setRouting(NONE);
    await providerFails({ world, index: 0, failure: 'authentication' });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();
    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.state.ports.signInAsks).toHaveLength(1);

    world.state.ports.setRouting(ready('codex'));
    world.state.ports.setProviderAvailability({ provider: 'codex', state: 'available' });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(turnOf(world, 1).routedModel?.provider).toBe('codex');
    expect(world.state.ports.signInAsks).toHaveLength(1);
    expect((await delegationOf(world)).routing['failovers']).toHaveLength(1);
  });

  it('keeps a helper held when the only provider that flips is locked out by routing_lock', async () => {
    const world = await startWith();
    await world.state.world.db.execute(
      'INSERT OR IGNORE INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 9, ?, ?)',
      [turnOf(world, 0).childAgentId, AUTO_SEED_SESSION, 'helper', 'running'],
    );
    await world.state.world.db.execute('UPDATE agents SET routing_lock = ? WHERE id = ?', [
      JSON.stringify({ provider: 'anthropic', model: 'standard-model' }),
      turnOf(world, 0).childAgentId,
    ]);
    world.state.ports.setRouting(ready('codex'));
    await providerFails({ world, index: 0, failure: 'authentication' });
    await world.runtime.drive(world.treeId);

    world.state.ports.setProviderAvailability({ provider: 'codex', state: 'available' });
    await world.runtime.drive(world.treeId);
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.state.ports.signInAsks).toHaveLength(1);

    world.state.ports.setProviderAvailability({ provider: 'anthropic', state: 'available' });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();
    expect(turnOf(world, 1).routedModel?.provider).toBe('anthropic');
  });

  it('is never timed out while a held failover waits for its provider', async () => {
    const world = await startWith({ routing: ready('anthropic', 'pin') });
    await providerFails({ world, index: 0, failure: 'authentication' });
    await world.runtime.drive(world.treeId);
    expect(world.state.ports.signInAsks).toHaveLength(1);

    world.state.world.clock.advance({ ms: 45 * 60_000 });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();
    expect(await delegationOf(world)).toMatchObject({ outcome: null });
    expect(world.state.ports.childTurns).toHaveLength(1);

    world.state.ports.setProviderAvailability({ provider: 'anthropic', state: 'available' });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
  });

  it('carries the question and the answer of a helper that had resumed into the new kickoff', async () => {
    const world = await startWith();
    await childTurnEnds({
      world,
      index: 0,
      text: 'I need a choice.\n<<ctx-question blocking="true">>Which export format?<</ctx-question>>',
    });
    await autoAnswers({
      world,
      delegationId: (await delegationOf(world)).id,
      questionId: `question-${turnOf(world, 0).attemptId}`,
      text: 'Use json lines.',
    });
    await autoTurnEnds({ world });
    expect(world.state.ports.childTurns).toHaveLength(2);
    world.state.ports.setRouting(ready('codex'));

    await providerFails({ world, index: 1, failure: 'authentication' });

    const kickoff = turnOf(world, 2).text;
    expect(kickoff).toContain('Which export format?');
    expect(kickoff).toContain('Use json lines.');
  });

  it('does not replay the move when the moved helper later misses its closing line', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));
    await providerFails({ world, index: 0, failure: 'authentication' });
    const requests = world.state.ports.routingRequests.length;

    await childTurnEnds({ world, index: 1, text: PARTIAL });

    expect(world.state.ports.childTurns).toHaveLength(3);
    expect(turnOf(world, 2).text).toContain('This is the only reminder.');
    expect(turnOf(world, 2).text).not.toContain('The provider you ran on stopped');
    expect(world.state.ports.routingRequests).toHaveLength(requests);
    expect((await delegationOf(world)).routing['failovers']).toHaveLength(1);
  });

  it('moves at most twice, then asks', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));
    await providerFails({ world, index: 0, failure: 'rate_limit' });
    world.state.ports.setRouting(ready('gemini'));
    await providerFails({ world, index: 1, failure: 'rate_limit' });
    expect(world.state.ports.childTurns).toHaveLength(3);
    expect(turnOf(world, 2).routedModel?.provider).toBe('gemini');

    world.state.ports.setProviderAvailability({ provider: 'gemini', state: 'rate-limited' });
    world.state.ports.setRouting(ready('copilot'));
    await providerFails({ world, index: 2, failure: 'rate_limit' });

    expect(world.state.ports.childTurns).toHaveLength(3);
    expect(world.state.ports.signInAsks).toHaveLength(1);
    expect(world.state.ports.signInAsks[0]).toMatchObject({ provider: 'gemini' });
  });

  it('drops a late end of the attempt that already moved', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));
    await providerFails({ world, index: 0, failure: 'authentication' });

    await providerFails({ world, index: 0, failure: 'authentication' });

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(world.state.ports.providerFailures).toHaveLength(1);
  });
});

describe('a helper whose model the account cannot run', () => {
  it('moves once to the next provider in the order, writes one quiet line and keeps the provider healthy', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));

    await modelRefused({ world, index: 0 });

    expect(turnOf(world, 1)).toMatchObject({
      delegationId: turnOf(world, 0).delegationId,
      routedModel: { provider: 'codex', model: 'standard-model' },
    });
    expect(turnOf(world, 1).text).toContain('its model is not on this account');
    expect(world.state.ports.providerFailures).toEqual([]);
    expect((await delegationOf(world)).routing['failovers']).toEqual([
      "moved Implementer from Claude to Codex: its model isn't on this account",
    ]);
    expect(await delegationOf(world)).toMatchObject({ state: 'running', outcome: null });
    expect(world.errors).toEqual([]);
  });

  it('fails once, with its cause, when no other provider can take the work', async () => {
    const world = await startWith();
    world.state.ports.setRouting(NONE);

    await modelRefused({ world, index: 0 });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(world.state.ports.providerFailures).toEqual([]);
    expect(await delegationOf(world)).toMatchObject({
      outcome: 'failed',
      reason: 'model_not_available',
    });
  });

  it('never moves a second time when the next provider refuses the model too', async () => {
    const world = await startWith();
    world.state.ports.setRouting(ready('codex'));
    await modelRefused({ world, index: 0 });
    world.state.ports.setRouting(ready('cursor'));

    await modelRefused({ world, index: 1 });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(2);
    expect(world.state.ports.providerFailures).toEqual([]);
    expect((await delegationOf(world)).routing['failovers']).toHaveLength(1);
    expect(await delegationOf(world)).toMatchObject({
      outcome: 'failed',
      reason: 'model_not_available',
    });
  });

  it('does not move a pinned helper', async () => {
    const world = await startWith({ routing: ready('anthropic', 'pin') });
    world.state.ports.setRouting(ready('codex'));

    await modelRefused({ world, index: 0 });
    await world.runtime.drive(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.childTurns).toHaveLength(1);
    expect(await delegationOf(world)).toMatchObject({ outcome: 'failed' });
  });
});
