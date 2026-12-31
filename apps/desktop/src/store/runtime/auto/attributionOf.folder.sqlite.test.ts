import { describe, expect, it } from 'vitest';
import { getAutoDelegation, listAutoDelegations } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { writeAutoLevel } from './level/writeAutoLevel';
import type { RunChanges } from './mount/placePorts';
import { HARBORLINE_PLACE } from './testing/fakePorts';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

type StartParams = Readonly<{ role?: string; more?: Readonly<Record<string, unknown>> }>;

const startInFolder = async ({
  role = 'implementer',
  more = {},
}: StartParams = {}): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  world.state.ports.setMounts([HARBORLINE_PLACE]);
  world.state.ports.setTaskPlaces({
    namedPlaceIds: [],
    isRepositoryNamed: false,
    hasRepositories: false,
  });
  await userSays({ world, id: 'outbox-user-1', text: 'add the booking form' });
  await autoDelegates({
    world,
    spec: {
      children: [{ role, task: 'add the booking form', reason: 'a code change', ...more }],
    },
  });
  await autoTurnEnds({ world });
  return world;
};

const delegationOf = async (world: RuntimeWorld) => {
  const [row] = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
  if (row === undefined) {
    throw new Error('a delegation was expected');
  }
  const delegation = await getAutoDelegation({ db: world.state.world.db, delegationId: row.id });
  return delegation ?? row;
};

type EndParams = Readonly<{ world: RuntimeWorld; changes: RunChanges }>;

const endWith = async ({ world, changes }: EndParams): Promise<string> => {
  world.state.ports.setRunChanges(changes);
  const turn = world.state.ports.childTurns[0];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  await childTurnEnds({
    world,
    index: 0,
    text: `<<outcome>>Added the booking form<</outcome>>\n<<step-done id="${turn.childAgentId}">>`,
  });
  return world.state.ports.autoTurns[1]?.text ?? '';
};

const SAVED: RunChanges = {
  kind: 'saved',
  files: [
    { path: 'src/booking.ts', change: 'added', added: 40, removed: 0 },
    { path: 'src/app.ts', change: 'modified', added: 3, removed: 1 },
  ],
  patch: null,
};

describe('what an agent changed in a folder', () => {
  it('dirty files of before are not listed', async () => {
    const world = await startInFolder();
    world.state.ports.setSnapshots(HARBORLINE_PLACE.worktreePath ?? '', [
      {
        head: 'abc123',
        entries: [{ path: 'notes/old-draft.md', hash: 'draft-1' }],
        isPartial: false,
      },
    ]);

    const text = await endWith({ world, changes: SAVED });

    expect(text).toContain('src/booking.ts (attempt, added, +40 -0)');
    expect(text).toContain('src/app.ts (attempt, modified, +3 -1)');
    expect(text).not.toContain('old-draft.md');
    expect((await delegationOf(world)).result).toMatchObject({
      verified: { changedTotals: { files: 2, added: 43, removed: 1 }, changedLines: 44 },
    });
    expect(world.errors).toEqual([]);
  });

  it('reads the changes of every run of the work', async () => {
    const world = await startInFolder();
    const runId = world.state.ports.childTurns[0]?.runId ?? '';

    await endWith({ world, changes: SAVED });

    expect(world.state.ports.runChangeReads).toEqual([
      expect.objectContaining({ placeId: HARBORLINE_PLACE.id, runIds: [runId] }),
    ]);
  });

  it('a file rule reads the saved turn', async () => {
    const world = await startInFolder();
    await writeAutoLevel({
      db: world.state.world.db,
      target: { sessionId: AUTO_SEED_SESSION },
      level: 3,
    });

    await endWith({
      world,
      changes: {
        kind: 'saved',
        files: [{ path: '.husky/pre-commit', change: 'modified', added: 1, removed: 0 }],
        patch: null,
      },
    });

    const delegation = await delegationOf(world);
    expect(delegation.outcome).toBe('failed');
    expect(delegation.reason).toContain('it changed .husky/pre-commit');
  });

  it('a list that was not saved is never told as no changes', async () => {
    const world = await startInFolder();

    const text = await endWith({ world, changes: { kind: 'unsaved' } });

    expect(text).toContain('The list of changes could not be saved');
    expect((await delegationOf(world)).result).toMatchObject({
      verified: { isChangeListUnsaved: true, changedFiles: [] },
    });
  });

  it('a long list keeps its true totals and says how many are left out', async () => {
    const world = await startInFolder();

    const text = await endWith({
      world,
      changes: {
        kind: 'saved',
        files: Array.from({ length: 60 }, (_, index) => ({
          path: `src/page-${index}.ts`,
          change: 'added' as const,
          added: 1,
          removed: 0,
        })),
        patch: null,
      },
    });

    expect(text).toContain('and 10 more');
    expect((await delegationOf(world)).result).toMatchObject({
      verified: { changedTotals: { files: 60, added: 60, removed: 0 } },
    });
  });

  it('git is not read, no check runs and nothing is said about a push', async () => {
    const world = await startInFolder();

    const text = await endWith({ world, changes: SAVED });

    expect(world.state.ports.remoteReads).toEqual([]);
    expect((await delegationOf(world)).result).toMatchObject({ verified: { checks: [] } });
    expect(text).not.toContain('not pushed');
    expect(text).not.toContain('online');
  });
});

describe('starting an agent in a folder', () => {
  it('starts in the folder it has now', async () => {
    const world = await startInFolder();

    expect(world.state.ports.childTurns[0]?.mountTarget).toMatchObject({
      mountId: HARBORLINE_PLACE.id,
      worktreePath: HARBORLINE_PLACE.worktreePath,
    });
  });

  it('drops the push and says why', async () => {
    const world = await startInFolder({ more: { publish: 'push' } });

    const delegation = await delegationOf(world);
    expect(delegation.request).not.toHaveProperty('publish');
    expect(JSON.stringify(world.state.ports.childTurns[0]?.text)).not.toContain('publish');
  });

  it('gives the reviewer the files changed in this session', async () => {
    const world = await makeRuntimeWorld();
    world.state.ports.setMounts([HARBORLINE_PLACE]);
    world.state.ports.setTaskPlaces({
      namedPlaceIds: [],
      isRepositoryNamed: false,
      hasRepositories: false,
    });
    world.state.ports.setSessionChanges({
      kind: 'read',
      files: [{ path: 'src/booking.ts', change: 'added' }],
    });
    await userSays({ world, id: 'outbox-user-1', text: 'review the booking form' });
    await autoDelegates({
      world,
      spec: { children: [{ role: 'reviewer', task: 'review the form', reason: 'a review' }] },
    });
    await autoTurnEnds({ world });

    expect(world.state.ports.childTurns[0]?.text).toContain('- src/booking.ts (added)');
  });
});

type QueuedCase = Readonly<{
  name: string;
  mounts: ReadonlyArray<typeof HARBORLINE_PLACE>;
  sentence: string;
}>;

const LOST: ReadonlyArray<QueuedCase> = [
  {
    name: 'now works on branches',
    mounts: [],
    sentence: 'harborline now works on branches. Send this work again.',
  },
  {
    name: 'is gone',
    mounts: [{ ...HARBORLINE_PLACE, diskState: 'missing' }],
    sentence: 'The folder of harborline is gone. The user has to choose it again.',
  },
];

describe('a folder that changed while the agent waited in line', () => {
  it.each(LOST)('that $name starts nothing and tells the Lead', async ({ mounts, sentence }) => {
    const world = await makeRuntimeWorld();
    world.state.ports.setMounts([HARBORLINE_PLACE]);
    world.state.ports.setTaskPlaces({
      namedPlaceIds: [],
      isRepositoryNamed: false,
      hasRepositories: false,
    });
    await userSays({ world, id: 'outbox-user-1', text: 'add the booking form' });
    await autoDelegates({
      world,
      spec: { children: [{ role: 'implementer', task: 'add the form', reason: 'a change' }] },
    });
    world.state.ports.setMounts(mounts);
    await autoTurnEnds({ world });

    expect(world.state.ports.childTurns).toEqual([]);
    expect(world.state.ports.autoTurns[1]?.text).toContain(sentence);
  });
});
