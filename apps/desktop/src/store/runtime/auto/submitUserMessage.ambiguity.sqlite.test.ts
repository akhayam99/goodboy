import { describe, expect, it } from 'vitest';
import { isUserPayload } from '@goodboy/core/auto';
import { listAutoOutbox } from '@goodboy/db';
import { submitUserMessage } from './submitUserMessage';
import {
  batchInput,
  childInput,
  makeAutoWorld,
  registerPlan,
  WORLD_TREE,
  type AutoWorld,
} from './testing/autoWorld';
import { makeFakePorts } from './testing/fakePorts';

const setup = async () => {
  const world = await makeAutoWorld({
    agentIds: ['agent-planner', 'agent-reporter'],
    planIds: [
      { id: 'plan-1', agentId: 'agent-planner' },
      { id: 'plan-2', agentId: 'agent-reporter' },
    ],
  });
  await world.scheduler.admit(
    batchInput({
      requestId: 'request-plans',
      children: [
        childInput({ key: 'plan-a', role: 'planner', agentId: 'agent-planner' }),
        childInput({ key: 'plan-b', role: 'planner', agentId: 'agent-reporter' }),
      ],
    }),
  );
  await registerPlan({
    world,
    id: 'plan-1',
    agentId: 'agent-planner',
    delegationId: 'delegation-plan-a',
  });
  await registerPlan({
    world,
    id: 'plan-2',
    agentId: 'agent-reporter',
    delegationId: 'delegation-plan-b',
  });
  return {
    world,
    ctx: {
      db: world.db,
      scheduler: world.scheduler,
      ports: makeFakePorts(),
      now: world.clock.now,
    },
  };
};

type FactsOfParams = {
  readonly world: AutoWorld;
};

const lastFactsOf = async ({ world }: FactsOfParams) => {
  const rows = (await listAutoOutbox({ db: world.db, treeId: WORLD_TREE })).filter(
    (row) => row.kind === 'user',
  );
  const payload = rows[rows.length - 1]?.payload;
  return isUserPayload(payload) ? payload.facts : null;
};

describe('the ambiguity fact of a user message', () => {
  it('stays off for a plain instruction while two artifacts are live', async () => {
    const { world, ctx } = await setup();

    await submitUserMessage({ ctx, treeId: WORLD_TREE, text: 'run the tests in ledger-core' });

    expect(await lastFactsOf({ world })).toMatchObject({ isAmbiguous: false });
  });

  it('turns on when the words refer to an artifact and nothing says which', async () => {
    const { world, ctx } = await setup();

    await submitUserMessage({ ctx, treeId: WORLD_TREE, text: 'make the plan shorter' });

    expect(await lastFactsOf({ world })).toMatchObject({ isAmbiguous: true });
  });
});
