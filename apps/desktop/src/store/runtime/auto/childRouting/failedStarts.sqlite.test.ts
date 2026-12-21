import { describe, expect, it } from 'vitest';
import { bestCandidate, buildCandidates } from '@goodboy/core/providers';
import { listAutoDelegations } from '@goodboy/db';
import type { RoutingOutcome, RoutingRequest } from '../ports';
import { runAutoCommand } from '../runAutoCommand';
import { WORLD_GRANT } from '../testing/fakePorts';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const PLANNER = {
  role: 'planner',
  task: 'Plan the ledger export in ledger-core.',
  reason: 'A plan comes before the change.',
};

const INVESTIGATOR = {
  ...PLANNER,
  role: 'investigator',
  task: 'Find why the notify-relay side of the export stalls.',
};

const CURSOR_PICK: RoutingOutcome = {
  kind: 'ready',
  provider: 'cursor',
  model: 'sonnet-5.5',
  effort: 'xhigh',
  reason: 'Cursor: first in your order',
  proposal: 'none',
};

const REFUSAL = 'This agent runs only on the model Auto chose for it.';

const candidatePick = (request: RoutingRequest): RoutingOutcome => {
  const best = bestCandidate({
    list: buildCandidates({
      inputs: {
        defaultProvider: 'cursor',
        policy: [
          { id: 'cursor', state: 'on' },
          { id: 'anthropic', state: 'on' },
          { id: 'codex', state: 'on' },
        ],
      },
      need: {
        role: request.role,
        size: 'medium',
        scope: 'helper',
        failedStarts: request.failedStarts ?? null,
      },
    }),
  });
  if (best === null) {
    return { kind: 'blocked', code: 'no_provider', message: 'No provider fits this step.' };
  }
  return {
    kind: 'ready',
    provider: best.provider,
    model: best.model,
    effort: best.effort,
    reason: 'first in your order that fits',
    proposal: 'none',
  };
};

const twoRefusedStarts = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-user-1', text: 'plan the ledger export' });
  world.state.ports.setRouting(CURSOR_PICK);
  world.state.ports.setChildOutcome({
    kind: 'refused',
    reason: 'kickoff_failed',
    message: REFUSAL,
  });
  await autoDelegates({ world, spec: { children: [PLANNER, INVESTIGATOR] } });
  await autoTurnEnds({ world });
  return world;
};

type RetryParams = {
  readonly world: RuntimeWorld;
  readonly extra?: Readonly<Record<string, string>>;
};

const retryFirst = async ({ world, extra = {} }: RetryParams) => {
  const original = (
    await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })
  ).find((row) => row.request['task'] === PLANNER.task);
  const requests: RoutingRequest[] = [];
  const ctx = {
    ...world.state.ctx,
    ports: {
      ...world.state.ctx.ports,
      resolveRouting: async (request: RoutingRequest) => {
        requests.push(request);
        return candidatePick(request);
      },
    },
  };
  await userSays({ world, id: 'outbox-user-2', text: 'try the plan again' });
  await runAutoCommand({
    ctx,
    command: {
      verb: 'delegate',
      grant: { ...WORLD_GRANT, runId: world.state.ports.autoTurns.at(-1)?.runId ?? '' },
      args: {
        'request-id': 'request-retry',
        spec: JSON.stringify({
          children: [
            {
              retryOf: original?.id,
              reason: 'Once more.',
              task: 'Plan the export again, smaller.',
              ...extra,
            },
          ],
        }),
      },
    },
  });
  const delegations = await listAutoDelegations({
    db: world.state.world.db,
    treeId: world.treeId,
  });
  return { requests, retried: delegations.find((row) => row.retryOf === original?.id) };
};

describe('a helper that did not start', () => {
  it('moves the next pick for its role to another provider after two refused starts', async () => {
    const world = await twoRefusedStarts();
    const delegations = await listAutoDelegations({
      db: world.state.world.db,
      treeId: world.treeId,
    });
    expect(delegations.map((row) => row.reason)).toEqual([
      `kickoff_failed: ${REFUSAL}`,
      `kickoff_failed: ${REFUSAL}`,
    ]);

    const { requests, retried } = await retryFirst({ world });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.failedStarts).toEqual(['cursor']);
    expect(requests[0]?.agentLock ?? null).toBeNull();
    expect(retried?.routing['provider']).not.toBe('cursor');
    expect(retried?.routing['provider']).toBe('anthropic');
  });

  it('does not carry the route that failed into what the retry asked for', async () => {
    const world = await twoRefusedStarts();

    const { requests, retried } = await retryFirst({ world });

    expect(requests[0]?.fields).toMatchObject({ provider: undefined, model: undefined });
    expect(retried?.routing['requested']).toEqual({ provider: null, model: null, effort: null });
  });

  it('drops the failed route even when the Lead names it again on the retry', async () => {
    const world = await twoRefusedStarts();

    const { requests, retried } = await retryFirst({
      world,
      extra: { provider: 'cursor', model: 'sonnet-5.5' },
    });

    expect(requests[0]?.fields).toMatchObject({ provider: undefined, model: undefined });
    expect(retried?.routing['provider']).toBe('anthropic');
  });

  it('keeps the model of a helper that ran when a sibling of its role did not start', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'plan the ledger export' });
    world.state.ports.setRouting(CURSOR_PICK);
    await autoDelegates({ world, spec: { children: [PLANNER] } });
    await autoTurnEnds({ world });
    world.state.ports.setChildOutcome({
      kind: 'refused',
      reason: 'kickoff_failed',
      message: REFUSAL,
    });
    await userSays({ world, id: 'outbox-user-3', text: 'plan the notify-relay side too' });
    await autoDelegates({
      world,
      requestId: 'request-second',
      spec: { children: [{ ...PLANNER, task: 'Plan the notify-relay side of the export.' }] },
    });
    await autoTurnEnds({ world });
    world.state.ports.setChildOutcome(null);
    await childTurnEnds({
      world,
      index: 0,
      text: 'Planned the ledger export.',
      overrides: { exit: 'error' },
    });

    const { requests } = await retryFirst({ world });

    expect(requests).toHaveLength(1);
    expect(requests[0]?.failedStarts).toEqual(['cursor']);
    expect(requests[0]?.agentLock).toMatchObject({ provider: 'cursor', model: 'sonnet-5.5' });
  });

  it('settles a queued helper with the refusal when its only provider did not start', async () => {
    const world = await twoRefusedStarts();
    world.state.ports.setChildOutcome(null);
    await userSays({ world, id: 'outbox-user-4', text: 'map ledger-core, then plan again' });
    await autoDelegates({
      world,
      requestId: 'request-queued',
      spec: {
        children: [
          ...['a', 'b', 'c', 'd'].map((area) => ({
            role: 'scout',
            task: `map area ${area} of ledger-core`,
            reason: 'reading code',
          })),
          { ...PLANNER, task: 'Plan the ledger export after the maps.' },
        ],
      },
    });
    await autoTurnEnds({ world });
    const turnsBefore = world.state.ports.childTurns.length;
    world.state.ports.setRouting({
      kind: 'blocked',
      code: 'no_provider',
      message: 'No provider fits this step.',
    });
    await autoTurnEnds({ world });
    const scout = world.state.ports.childTurns[turnsBefore - 1];

    await childTurnEnds({
      world,
      index: turnsBefore - 1,
      text: `Mapped it.\n<<artifact v=1 kind=report>>\n{"title":"Area map","format":"markdown","content":"mapped"}\n<</artifact>>\n<<step-done id="${String(scout?.childAgentId)}">>`,
    });

    const planner = (
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })
    ).find(
      (row) =>
        row.role === 'planner' && row.request['task'] === 'Plan the ledger export after the maps.',
    );
    expect(world.state.ports.childTurns).toHaveLength(turnsBefore);
    expect(planner?.outcome).toBe('blocked');
    expect(planner?.reason).toBe('no_provider: No provider fits this step.');
  });

  it('strikes a provider whose model the account refused when the Lead retries the role', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'plan the ledger export' });
    world.state.ports.setRouting(CURSOR_PICK);
    await autoDelegates({ world, spec: { children: [PLANNER] } });
    await autoTurnEnds({ world });
    await childTurnEnds({
      world,
      index: 0,
      text: 'Could not run.',
      overrides: { exit: 'error', failure: 'model_not_available' },
    });

    const { requests, retried } = await retryFirst({ world });

    expect(requests[0]?.failedStarts).toEqual(['cursor']);
    expect(retried?.routing['provider']).not.toBe('cursor');
  });
});
