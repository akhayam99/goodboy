import { describe, expect, it } from 'vitest';
import { listAutoDelegations } from '@goodboy/db';
import type { ProviderId } from '@goodboy/types';
import { LEDGER_MOUNT, READY_ROUTING } from '../testing/fakePorts';
import {
  autoCommand,
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const EXTRA = 'Keep the old column names too.';

type ProviderParams = {
  readonly provider: ProviderId;
};

const twoWriters = async ({ provider }: ProviderParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 40 });
  if (READY_ROUTING.kind !== 'ready') {
    throw new Error('a ready routing was expected');
  }
  world.state.ports.setRouting({ ...READY_ROUTING, provider });
  await userSays({ world, id: 'outbox-user-1', text: 'change the export and the retry' });
  await autoTurnEndsWithBlock({
    world,
    block: {
      action: 'delegate',
      requestId: 'request-writers',
      children: ['export', 'retry'].map((area) => ({
        role: 'implementer',
        task: `change the ${area} code of ledger-core`,
        reason: 'a change',
        mount: LEDGER_MOUNT.id,
      })),
    },
  });
  await userSays({ world, id: 'outbox-note', text: 'keep the old names in the retry' });
  return world;
};

const queuedIdOf = async (world: RuntimeWorld): Promise<string> => {
  const rows = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
  const queued = rows.find((row) => row.state === 'accepted');
  if (queued === undefined) {
    throw new Error('a queued writer was expected');
  }
  return queued.id;
};

const send = (world: RuntimeWorld, delegation: string) =>
  autoCommand({ world, verb: 'message', args: { delegation, text: EXTRA } });

const endFirst = async (world: RuntimeWorld): Promise<void> => {
  const [first] = world.state.ports.childTurns;
  await autoTurnEnds({ world, text: 'Told the second one.' });
  await childTurnEnds({
    world,
    index: 0,
    text: `Changed the export.\n<<step-done id="${String(first?.childAgentId)}">>`,
  });
};

describe('a message of the Lead to an agent that has not started', () => {
  it.each(['anthropic', 'cursor'] as const)(
    'is in its brief when it starts on %s',
    async (provider) => {
      const world = await twoWriters({ provider });

      const outcome = await send(world, await queuedIdOf(world));

      expect(outcome).toMatchObject({ isOk: true, data: { queued: true, sent: 1 } });
      expect(world.state.ports.childMessages).toEqual([]);
      await endFirst(world);
      expect(world.state.ports.childTurns).toHaveLength(2);
      expect(world.state.ports.childTurns[1]?.text).toContain(EXTRA);
      expect(world.state.ports.childTurns[0]?.text).not.toContain(EXTRA);
    },
  );

  it('is kept once when the same turn sends it again', async () => {
    const world = await twoWriters({ provider: 'anthropic' });
    const queued = await queuedIdOf(world);

    await send(world, queued);
    const again = await send(world, queued);

    expect(again).toMatchObject({ isOk: true, data: { replayed: true, sent: 1 } });
    await endFirst(world);
    expect(world.state.ports.childTurns[1]?.text.split(EXTRA)).toHaveLength(2);
  });
});
