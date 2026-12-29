import { describe, expect, it } from 'vitest';
import {
  approveAutoArtifact,
  getAutoTree,
  listAutoDelegations,
  listAutoOutbox,
  setAutoTreePermissionsIfUnchanged,
} from '@goodboy/db';
import { AUTO_SEED_ROOT } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type ArtifactId } from '@goodboy/types';
import {
  autoDelegates,
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';
import { readLeadPlan } from './plan/readLeadPlan';

const SMALL_FIX = {
  children: [
    {
      role: 'implementer',
      task: 'rename the retry limit constant in ledger-core',
      reason: 'a change of one file',
      mount: 'mount-ledger-core',
    },
  ],
};

const LEDGER = '/work/harborline/ledger-core';

const patchOf = ({ lines }: { readonly lines: number }) =>
  [
    'diff --git a/src/retry/policy.ts b/src/retry/policy.ts',
    '--- a/src/retry/policy.ts',
    '+++ b/src/retry/policy.ts',
    '@@ -1,1 +1,1 @@',
    ...Array.from({ length: lines }, (_, index) => `+const LIMIT_${index} = ${index};`),
  ].join('\n');

const changes = ({
  world,
  files = ['src/retry/policy.ts'],
  lines = 4,
}: {
  readonly world: RuntimeWorld;
  readonly files?: ReadonlyArray<string>;
  readonly lines?: number;
}) => {
  world.state.ports.setSnapshots(LEDGER, [
    { head: 'abc123', entries: [], isPartial: false },
    { head: 'def456', entries: [], isPartial: false },
  ]);
  world.state.ports.setCommittedFiles(LEDGER, files);
  world.state.ports.setPatch(LEDGER, patchOf({ lines }));
};

const done = (childAgentId: string, text = 'Finished.') =>
  `${text}\n<<step-done id="${childAgentId}">>`;

const startedSolo = async ({
  spec = SMALL_FIX,
  files,
  lines,
}: {
  readonly spec?: unknown;
  readonly files?: ReadonlyArray<string>;
  readonly lines?: number;
} = {}): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-user-1', text: 'rename the retry limit' });
  changes({ world, files, lines });
  await autoDelegates({ world, spec });
  await autoTurnEnds({ world });
  return world;
};

const phaseOf = async (world: RuntimeWorld) =>
  (await getAutoTree({ db: world.state.world.db, treeId: world.treeId }))?.phase;

describe('a small change handed to one solo implementer', () => {
  it('ends the tree on its result with exactly one Lead turn and no results row', async () => {
    const world = await startedSolo();
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Renamed it.') });

    expect(world.state.ports.autoTurns).toHaveLength(1);
    expect(await phaseOf(world)).toBe('done');
    const rows = await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.filter((row) => row.kind === 'results')).toHaveLength(0);
    const delegations = await listAutoDelegations({
      db: world.state.world.db,
      treeId: world.treeId,
    });
    expect(delegations.map((delegation) => [delegation.state, delegation.outcome])).toEqual([
      ['settled', 'completed'],
    ]);
    expect(world.errors).toEqual([]);
  });

  it('wakes the Lead again when the user writes after it', async () => {
    const world = await startedSolo();
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }
    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId) });

    await userSays({ world, id: 'outbox-user-2', text: 'now the same in notify-relay' });

    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it('still wakes the Lead when the solo implementer is blocked', async () => {
    const world = await startedSolo();
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({
      world,
      index: 0,
      text: `Cannot build.\n<<step-done id="${turn.childAgentId}" status="blocked">>`,
    });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(world.state.ports.autoTurns[1]?.text).toContain(': blocked, needs_user');
  });

  it('still wakes the Lead when the solo implementer fails to close its work', async () => {
    const world = await startedSolo();

    await childTurnEnds({ world, index: 0, text: 'I think that is done, trust me.' });
    await childTurnEnds({ world, index: 1, text: 'It really is done.' });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(world.state.ports.autoTurns[1]?.text).toContain(': failed, no_closing_envelope');
  });

  it('delivers the result as usual when the light flag sits on a role that is not a writer', async () => {
    const world = await startedSolo({
      spec: {
        children: [
          {
            role: 'scout',
            task: 'find the retry limit in ledger-core',
            reason: 'reading code',
            mount: 'mount-ledger-core',
            difficulty: 'light',
          },
        ],
      },
    });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Found it.') });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(world.state.ports.autoTurns[1]?.text).toContain('Found it.');
  });

  it('ends the tree on the measured diff with no weight word on the delegation', async () => {
    const world = await startedSolo({ files: ['src/retry/policy.ts', 'src/retry/policy.test.ts'] });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Renamed it.') });

    expect(world.state.ports.autoTurns).toHaveLength(1);
    expect(await phaseOf(world)).toBe('done');
  });

  it('delivers the result as usual when the diff is past 2 files', async () => {
    const world = await startedSolo({ files: ['a.ts', 'b.ts', 'c.ts'] });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Renamed it.') });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(await phaseOf(world)).toBe('deciding');
  });

  it('delivers the result as usual when the diff is past 30 lines', async () => {
    const world = await startedSolo({ lines: 31 });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Renamed it.') });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(await phaseOf(world)).toBe('deciding');
  });

  it('starts a planner beside a light writer and tells the Lead it was too many', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'rename the retry limit' });

    const outcome = await autoDelegates({
      world,
      spec: {
        children: [
          { ...SMALL_FIX.children[0], difficulty: 'light' },
          { role: 'planner', task: 'plan the rename in ledger-core', reason: 'a plan first' },
        ],
      },
    });

    expect(outcome).toMatchObject({ isOk: true });
    expect(JSON.stringify(outcome)).toContain('fewer agents');
    expect(
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId }),
    ).toHaveLength(2);
  });
});

describe('a solo run after the first one of a conversation', () => {
  it('ends the tree for a second lone light writer, with no extra Lead turn', async () => {
    const world = await startedSolo();
    const first = world.state.ports.childTurns[0];
    if (first === undefined) {
      throw new Error('one child was expected');
    }
    await childTurnEnds({ world, index: 0, text: done(first.childAgentId) });
    world.state.world.clock.advance({ ms: 1_000 });
    await userSays({ world, id: 'outbox-user-2', text: 'now the same in notify-relay' });
    expect(world.state.ports.autoTurns).toHaveLength(2);

    changes({ world });
    world.state.world.clock.advance({ ms: 1_000 });
    await autoDelegates({
      world,
      requestId: 'request-2',
      spec: {
        children: [{ ...SMALL_FIX.children[0], task: 'rename the retry limit in notify-relay' }],
      },
    });
    await autoTurnEnds({ world });
    const second = world.state.ports.childTurns[1];
    if (second === undefined) {
      throw new Error('a second child was expected');
    }
    await childTurnEnds({ world, index: 1, text: done(second.childAgentId, 'Renamed it too.') });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(await phaseOf(world)).toBe('done');
    expect(world.errors).toEqual([]);
  });

  it('ends the tree when a light agent comes back not ok, is continued once and then is ok', async () => {
    const world = await startedSolo();
    const first = world.state.ports.childTurns[0];
    if (first === undefined) {
      throw new Error('one child was expected');
    }
    await childTurnEnds({
      world,
      index: 0,
      text: 'I could not finish this.',
      overrides: { exit: 'error' },
    });
    expect(world.state.ports.autoTurns).toHaveLength(2);
    const original = (
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })
    )[0];

    world.state.world.clock.advance({ ms: 1_000 });
    const outcome = await autoDelegates({
      world,
      requestId: 'request-continue',
      spec: { children: [{ retryOf: original?.id, reason: 'the build is fixed now' }] },
    });
    await autoTurnEnds({ world });
    const again = world.state.ports.childTurns[1];
    if (again === undefined) {
      throw new Error('the continued child was expected');
    }
    await childTurnEnds({ world, index: 1, text: done(again.childAgentId, 'Renamed it.') });

    expect(outcome).toMatchObject({ isOk: true });
    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(await phaseOf(world)).toBe('done');
  });
});

describe('a light writer that ends while an earlier agent still runs', () => {
  it('does not end the tree, and the earlier agent still reaches the Lead', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'map the retry code' });
    await autoDelegates({
      world,
      spec: {
        children: [
          {
            role: 'implementer',
            task: 'add the export in notify-relay',
            reason: 'a code change',
            mount: 'mount-notify-relay',
          },
        ],
      },
    });
    await autoTurnEnds({ world });
    world.state.world.clock.advance({ ms: 1_000 });
    await userSays({ world, id: 'outbox-user-2', text: 'and rename the retry limit' });
    await autoDelegates({ world, requestId: 'request-2', spec: SMALL_FIX });
    await autoTurnEnds({ world });
    const slow = world.state.ports.childTurns[0];
    const light = world.state.ports.childTurns[1];
    if (slow === undefined || light === undefined) {
      throw new Error('two children were expected');
    }
    await childTurnEnds({ world, index: 1, text: done(light.childAgentId, 'Renamed it.') });
    const turnsBefore = world.state.ports.autoTurns.length;

    await childTurnEnds({ world, index: 0, text: done(slow.childAgentId, 'Added the export.') });

    expect(await phaseOf(world)).not.toBe('done');
    expect(world.state.ports.autoTurns.length).toBeGreaterThan(turnsBefore);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('Added the export.');
  });
});

describe('a light writer that ends while the results of an earlier agent wait', () => {
  it('keeps the tree open when the Lead closes the work, and the Lead hears the earlier agent', async () => {
    const world = await makeRuntimeWorld();
    const permitted = await setAutoTreePermissionsIfUnchanged({
      db: world.state.world.db,
      treeId: world.treeId,
      expected: '{}',
      permissions: JSON.stringify({ closeWork: 'lead' }),
      nowMs: 1,
    });
    expect(permitted).toEqual({ kind: 'applied' });
    await userSays({ world, id: 'outbox-user-1', text: 'add the export' });
    await autoDelegates({
      world,
      spec: {
        children: [
          {
            role: 'implementer',
            task: 'add the export in ledger-core',
            reason: 'a code change',
            mount: 'mount-ledger-core',
          },
        ],
      },
    });
    await autoTurnEnds({ world });
    world.state.world.clock.advance({ ms: 1_000 });
    await userSays({ world, id: 'outbox-user-2', text: 'and rename the retry limit' });
    const slow = world.state.ports.childTurns[0];
    if (slow === undefined) {
      throw new Error('one child was expected');
    }
    await childTurnEnds({ world, index: 0, text: done(slow.childAgentId, 'Added the export.') });
    world.state.world.clock.advance({ ms: 1_000 });
    await autoDelegates({ world, requestId: 'request-2', spec: SMALL_FIX });
    await autoTurnEnds({ world });
    const light = world.state.ports.childTurns[1];
    if (light === undefined) {
      throw new Error('a second child was expected');
    }

    await childTurnEnds({ world, index: 1, text: done(light.childAgentId, 'Renamed it.') });

    expect(await phaseOf(world)).not.toBe('finished');
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('Added the export.');
    expect(world.state.ports.autoTurns.map((turn) => turn.text).join('\n')).toContain(
      'Renamed it.',
    );
  });
});

describe('a small change that is not the whole job', () => {
  it('does not end the run when the Lead says more follows', async () => {
    const world = await makeRuntimeWorld();
    await userSays({
      world,
      id: 'outbox-user-1',
      text: 'fix the typo in ledger-core, then add the retry test in notify-relay',
    });
    changes({ world });
    await autoDelegates({
      world,
      spec: { children: [{ ...SMALL_FIX.children[0], task: 'fix the typo', more: true }] },
    });
    await autoTurnEnds({ world });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Fixed the typo.') });

    expect(world.state.ports.autoTurns).toHaveLength(2);
    expect(world.state.ports.autoTurns[1]?.text).toContain('Fixed the typo.');
    expect(await phaseOf(world)).toBe('deciding');
  });

  it('still ends the run when more is not a boolean', async () => {
    const world = await startedSolo({
      spec: { children: [{ ...SMALL_FIX.children[0], more: 'true' }] },
    });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId) });

    expect(world.state.ports.autoTurns).toHaveLength(1);
    expect(await phaseOf(world)).toBe('done');
  });

  it('does not end the run for the first writer of an approved plan', async () => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await userSays({ world, id: 'outbox-user-1', text: 'move the credit retry to the ledger' });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'plan',
        title: 'Credit retry',
        approach: 'Change the ledger first, then the notify relay that reads it.',
        steps: [
          { id: '1', title: 'Ledger', task: 'Change ledger-core.', after: [] },
          { id: '2', title: 'Relay', task: 'Change notify-relay.', after: ['1'] },
        ],
      },
    });
    const plan = await readLeadPlan({
      db: world.state.world.db,
      tree: { id: world.treeId, rootAgentId: AUTO_SEED_ROOT },
    });
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan?.artifactId ?? brandId<ArtifactId>({ value: '' }),
      expectedRevision: 1,
    });
    await userSays({ world, id: 'outbox-user-2', text: 'go on' });
    changes({ world });
    await autoTurnEndsWithBlock({
      world,
      block: {
        action: 'delegate',
        requestId: 'r1',
        children: [{ ...SMALL_FIX.children[0], step: '1' }],
      },
    });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }
    const turnsBefore = world.state.ports.autoTurns.length;

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Step 1 done.') });

    expect(world.state.ports.autoTurns.length).toBeGreaterThan(turnsBefore);
    expect(await phaseOf(world)).not.toBe('done');
  });

  it('does not end the run when an investigator ran for the same message', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'why did the retry break?' });
    await autoDelegates({
      world,
      spec: {
        children: [
          {
            role: 'investigator',
            task: 'find why the retry broke in ledger-core',
            reason: 'unknown cause',
            mount: 'mount-ledger-core',
          },
        ],
      },
    });
    await autoTurnEnds({ world });
    const finder = world.state.ports.childTurns[0];
    if (finder === undefined) {
      throw new Error('one child was expected');
    }
    await childTurnEnds({ world, index: 0, text: done(finder.childAgentId, 'The limit is off.') });
    changes({ world, lines: 10 });
    world.state.world.clock.advance({ ms: 1_000 });
    await autoDelegates({ world, requestId: 'request-2', spec: SMALL_FIX });
    await autoTurnEnds({ world });
    const fixer = world.state.ports.childTurns[1];
    if (fixer === undefined) {
      throw new Error('a second child was expected');
    }
    const turnsBefore = world.state.ports.autoTurns.length;

    await childTurnEnds({ world, index: 1, text: done(fixer.childAgentId, 'Fixed the limit.') });

    expect(world.state.ports.autoTurns.length).toBeGreaterThan(turnsBefore);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('Fixed the limit.');
    expect(await phaseOf(world)).not.toBe('done');
  });

  it('does not end the run when the user wrote while the writer worked', async () => {
    const world = await startedSolo();
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('one child was expected');
    }
    world.state.world.clock.advance({ ms: 1_000 });
    await userSays({ world, id: 'outbox-user-2', text: 'also check notify-relay' });

    await childTurnEnds({ world, index: 0, text: done(turn.childAgentId, 'Renamed it.') });

    expect(await phaseOf(world)).not.toBe('done');
    const rows = await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId });
    expect(rows.filter((row) => row.kind === 'results')).toHaveLength(1);
  });
});
