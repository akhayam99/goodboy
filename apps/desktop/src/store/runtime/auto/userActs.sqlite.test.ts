import { describe, expect, it } from 'vitest';
import { insertSessionEvent } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import {
  brandId,
  type IsoDateTime,
  type SessionEventId,
  type SessionEventKind,
} from '@goodboy/types';
import { LEDGER_MOUNT } from './testing/fakePorts';
import {
  autoTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

type ActParams = {
  readonly world: RuntimeWorld;
  readonly id: string;
  readonly kind: SessionEventKind;
};

const userActs = async ({ world, id, kind }: ActParams): Promise<void> => {
  world.state.world.clock.advance({ ms: 1000 });
  await insertSessionEvent({
    db: world.state.world.db,
    event: {
      id: brandId<SessionEventId>({ value: id }),
      sessionId: AUTO_SEED_SESSION,
      kind,
      payload: { mountId: LEDGER_MOUNT.id, number: 421, repository: 'harborline/ledger-core' },
      createdAt: brandId<IsoDateTime>({
        value: new Date(world.state.world.clock.now()).toISOString(),
      }),
    },
  });
  world.state.world.clock.advance({ ms: 1000 });
};

const textOf = (world: RuntimeWorld, index: number): string =>
  world.state.ports.autoTurns[index]?.text ?? '';

const worldAfterFirstTurn = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });
  await autoTurnEnds({ world });
  return world;
};

describe('what the user did by hand reaches the Lead as facts', () => {
  it('tells the Lead once that the user merged the pull request of ledger-core', async () => {
    const world = await worldAfterFirstTurn();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, {
      number: 421,
      url: 'https://github.com/harborline/ledger-core/pull/421',
      state: 'merged',
      checks: null,
    });
    await userActs({ world, id: 'event-merged-1', kind: 'pr_merged' });

    await userSays({ world, id: 'outbox-user-2', text: 'also add the csv header' });

    const second = textOf(world, 1);
    expect(second).toContain('The user merged the pull request #421 of ledger-core.');
    expect(second).toContain('New work needs a new task');
    expect(second).toContain(
      `${LEDGER_MOUNT.id} (ledger-core, branch ${LEDGER_MOUNT.branch}, finished: its pull request ended)`,
    );
    expect(second).not.toContain('PULL REQUEST ALREADY OPEN');

    await autoTurnEnds({ world });
    await userSays({ world, id: 'outbox-user-3', text: 'and a footer' });

    expect(textOf(world, 2)).not.toContain('The user merged');
  });

  it('says nothing of the user when the user did nothing by hand', async () => {
    const world = await worldAfterFirstTurn();

    await userSays({ world, id: 'outbox-user-2', text: 'also add the csv header' });

    expect(textOf(world, 1)).not.toContain('WHAT THE USER DID BY HAND');
    expect(textOf(world, 1)).not.toContain('finished: its pull request ended');
  });

  it('names a closed pull request and a rebase on their own lines', async () => {
    const world = await worldAfterFirstTurn();
    await userActs({ world, id: 'event-rebase-1', kind: 'rebase_requested' });
    await userActs({ world, id: 'event-closed-1', kind: 'pr_closed' });

    await userSays({ world, id: 'outbox-user-2', text: 'keep going' });

    expect(textOf(world, 1)).toContain('The user rebased ledger-core.');
    expect(textOf(world, 1)).toContain('closed the pull request #421 of ledger-core');
  });
});
