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
  readonly extra?: Readonly<Record<string, boolean>>;
};

const userActs = async ({ world, id, kind, extra = {} }: ActParams): Promise<void> => {
  world.state.world.clock.advance({ ms: 1000 });
  await insertSessionEvent({
    db: world.state.world.db,
    event: {
      id: brandId<SessionEventId>({ value: id }),
      sessionId: AUTO_SEED_SESSION,
      kind,
      payload: {
        mountId: LEDGER_MOUNT.id,
        number: 421,
        repository: 'harborline/ledger-core',
        ...extra,
      },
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

describe('what changed by hand reaches the Lead as facts', () => {
  it('tells the Lead once that the pull request of ledger-core was merged', async () => {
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
    expect(second).toContain('WHAT CHANGED SINCE YOUR LAST TURN');
    expect(second).toContain('The pull request #421 of ledger-core was merged.');
    expect(second).toContain('New work needs a new task');
    expect(second).toContain(
      `${LEDGER_MOUNT.id} (ledger-core, branch ${LEDGER_MOUNT.branch}, finished: its pull request ended)`,
    );
    expect(second).not.toContain('PULL REQUEST ALREADY OPEN');

    await autoTurnEnds({ world });
    await userSays({ world, id: 'outbox-user-3', text: 'and a footer' });

    expect(textOf(world, 2)).not.toContain('was merged.');
  });

  it('says nothing of the user when the user did nothing by hand', async () => {
    const world = await worldAfterFirstTurn();

    await userSays({ world, id: 'outbox-user-2', text: 'also add the csv header' });

    expect(textOf(world, 1)).not.toContain('WHAT CHANGED SINCE YOUR LAST TURN');
    expect(textOf(world, 1)).not.toContain('finished: its pull request ended');
  });

  it('names a closed pull request and a rebase on their own lines', async () => {
    const world = await worldAfterFirstTurn();
    await userActs({ world, id: 'event-rebase-1', kind: 'rebase_requested' });
    await userActs({ world, id: 'event-closed-1', kind: 'pr_closed' });

    await userSays({ world, id: 'outbox-user-2', text: 'keep going' });

    expect(textOf(world, 1)).toContain('ledger-core was rebased.');
    expect(textOf(world, 1)).toContain(
      'The pull request #421 of ledger-core was closed without a merge.',
    );
  });

  it('leaves out a change the Lead made itself', async () => {
    const world = await worldAfterFirstTurn();
    await userActs({
      world,
      id: 'event-closed-lead',
      kind: 'pr_closed',
      extra: { isByLead: true },
    });
    await userActs({
      world,
      id: 'event-detached-lead',
      kind: 'project_detached',
      extra: { isByLead: true },
    });

    await userSays({ world, id: 'outbox-user-2', text: 'keep going' });

    expect(textOf(world, 1)).not.toContain('WHAT CHANGED SINCE YOUR LAST TURN');
  });
});

describe('the finished sentence of a merge in a session with two mounts', () => {
  const MERGED = {
    number: 421,
    url: 'https://github.com/harborline/ledger-core/pull/421',
    state: 'merged',
    checks: null,
  } as const;

  it('names the finished repository and says the other mount is live', async () => {
    const world = await worldAfterFirstTurn();
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);
    await userActs({ world, id: 'event-merged-1', kind: 'pr_merged' });

    await userSays({ world, id: 'outbox-user-2', text: 'change notify-relay' });

    const second = textOf(world, 1);
    expect(second).toContain('This branch is finished in ledger-core.');
    expect(second).toContain('delegate no writer to ledger-core.');
    expect(second).toContain('notify-relay is still live: work there goes on as usual.');
  });

  it('leaves the sentence out when the same mount has a newer open pull request', async () => {
    const world = await worldAfterFirstTurn();
    await userActs({ world, id: 'event-merged-1', kind: 'pr_merged' });
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, {
      ...MERGED,
      number: 430,
      state: 'open',
    });

    await userSays({ world, id: 'outbox-user-2', text: 'change the csv header' });

    const second = textOf(world, 1);
    expect(second).toContain('The pull request #421 of ledger-core was merged.');
    expect(second).not.toContain('This branch is finished');
    expect(second).not.toContain('delegate no writer');
  });
});

describe('a tree stored before deliveries carried their time', () => {
  it('replays no past merge on the first turn after the upgrade', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await userActs({ world, id: 'event-old-merge', kind: 'pr_merged' });
    await userSays({ world, id: 'outbox-user-1', text: 'add the ledger export' });
    await autoTurnEnds({ world });
    await world.state.world.db.execute(
      "UPDATE auto_outbox SET payload_json = json_remove(payload_json, '$.delivery.at') WHERE state = 'accepted'",
      [],
    );
    world.state.world.clock.advance({ ms: 5000 });
    await autoTurnEnds({ world });

    await userSays({ world, id: 'outbox-user-2', text: 'keep going' });

    expect(textOf(world, 1)).not.toContain('WHAT CHANGED SINCE YOUR LAST TURN');
  });
});

describe('after the user chose to continue on a merged branch', () => {
  const MERGED = {
    number: 421,
    url: 'https://github.com/harborline/ledger-core/pull/421',
    state: 'merged',
    checks: null,
  } as const;

  const CHOICE =
    'The pull request is merged, the user chose to continue on this branch, so do the work here and open a new pull request.';

  it('states the fact and the choice, never the refusal, for the held message and the next one', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    world.state.ports.setMounts([LEDGER_MOUNT]);
    world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, MERGED);
    await userActs({ world, id: 'event-merged-1', kind: 'pr_merged' });
    const held = await world.runtime.say({ treeId: world.treeId, text: 'add the csv header' });
    const rowId = held.kind === 'queued' ? held.rowId : '';

    await world.runtime.sendNow({ treeId: world.treeId, rowId });
    await world.runtime.settled();

    const first = textOf(world, 0);
    expect(first).toContain('The pull request #421 of ledger-core was merged.');
    expect(first).toContain(CHOICE);
    expect(first).not.toContain('This branch is finished');
    expect(first).not.toContain('New work needs a new task');
    expect(first).not.toContain('finished: its pull request ended');

    await autoTurnEnds({ world });
    await world.runtime.say({ treeId: world.treeId, text: 'and a footer' });
    await world.runtime.settled();

    const second = textOf(world, 1);
    expect(second).toContain('and a footer');
    expect(second).not.toContain('This branch is finished');
    expect(second).not.toContain('New work needs a new task');
    expect(second).not.toContain('finished: its pull request ended');
  });
});
