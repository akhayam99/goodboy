import { describe, expect, it } from 'vitest';
import type { AutoLevel, PullRequestFrom } from '@goodboy/core/auto';
import { listLiveAutoAttempts, setWorkspaceValue } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { readAutoTreeViews } from '../../slices/auto-view/readAutoTreeViews';
import { createAskAnswerer } from './asks/createAskAnswerer';
import { leadAsksOf } from './asks/leadAsksOf';
import { writeAutoLevel } from './level/writeAutoLevel';
import { LEDGER_MOUNT } from './testing/fakePorts';
import { END, START } from './testing/publishWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });

type WorldParams = {
  readonly level: AutoLevel;
  readonly from: PullRequestFrom | null;
  readonly goal?: string;
  readonly stored?: Readonly<Record<string, string>>;
};

const worldOf = async ({
  level,
  from,
  goal = 'Add the ledger export',
  stored = {},
}: WorldParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  const { db } = world.state.world;
  await db.execute('UPDATE sessions SET goal = ? WHERE id = ?', [goal, AUTO_SEED_SESSION]);
  await writeAutoLevel({ db, target: { sessionId: AUTO_SEED_SESSION }, level });
  if (from !== null) {
    await setWorkspaceValue({
      db,
      workspaceId: WORKSPACE,
      key: 'reach.pullRequest',
      value: JSON.stringify(from),
    });
  }
  await db.execute('UPDATE auto_trees SET permissions = ? WHERE id = ?', [
    JSON.stringify(stored),
    world.treeId,
  ]);
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  return world;
};

const scribeOf = () => ({
  role: 'scribe',
  task: 'write the pull request of the ledger export',
  reason: 'pull request text is the work of a scribe',
  mount: LEDGER_MOUNT.id,
});

const scribeText = (childAgentId: string) =>
  [
    '<<pr-title>>Add the ledger export<</pr-title>>',
    '<<pr-body>>Exports the ledger as CSV.<</pr-body>>',
    `Done.\n<<step-done id="${childAgentId}">>`,
  ].join('\n');

type WorldOnlyParams = {
  readonly world: RuntimeWorld;
};

const asksOf = async ({ world }: WorldOnlyParams) => {
  const views = await readAutoTreeViews({
    db: world.state.world.db,
    sessionId: AUTO_SEED_SESSION,
  });
  return views.flatMap((view) => leadAsksOf({ view }));
};

type KindParams = WorldOnlyParams & {
  readonly kind: 'start' | 'push';
};

const allowAll = async ({ world, kind }: KindParams): Promise<void> => {
  const answer = createAskAnswerer({ runtimeOf: () => world.runtime });
  for (const ask of await asksOf({ world })) {
    if (ask.kind === kind) {
      await answer({ askId: ask.id, answer: 'allow' });
    }
  }
};

const startScribe = async ({ world }: WorldOnlyParams) => {
  const outcome = await autoDelegates({
    world,
    spec: { children: [scribeOf()] },
  });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  await allowAll({ world, kind: 'start' });
  await autoTurnEnds({ world });
  const turn = world.state.ports.childTurns[0];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  return turn;
};

const runScribe = async ({ world }: WorldOnlyParams) => {
  const turn = await startScribe({ world });
  await childTurnEnds({ world, index: 0, text: scribeText(turn.childAgentId) });
  await allowAll({ world, kind: 'push' });
};

const askCountOf = async ({ world }: WorldOnlyParams): Promise<number> =>
  (await asksOf({ world })).filter((ask) => ask.kind === 'pull_request').length;

describe('from which level the Lead opens a pull request by itself', () => {
  it('asks at level 2 and opens at level 3 with the default setting', async () => {
    const asking = await worldOf({ level: 2, from: null });
    await runScribe({ world: asking });
    expect(asking.state.ports.publications).toEqual([]);
    expect(await askCountOf({ world: asking })).toBe(1);

    const opening = await worldOf({ level: 3, from: null });
    await runScribe({ world: opening });
    expect(opening.state.ports.publications).toHaveLength(1);
    expect(await askCountOf({ world: opening })).toBe(0);
  });

  it('opens nothing for a scribe whose Lead another window runs by now', async () => {
    const world = await worldOf({ level: 3, from: null });
    const turn = await startScribe({ world });
    const { db } = world.state.world;
    await db.execute(
      "UPDATE auto_trees SET scheduler_owner = 'window-second', owner_lease_expires_at = ? WHERE id = ?",
      [Number.MAX_SAFE_INTEGER, world.treeId],
    );

    await childTurnEnds({ world, index: 0, text: scribeText(turn.childAgentId) });

    expect(world.state.ports.publications).toEqual([]);
    const live = await listLiveAutoAttempts({ db, treeId: world.treeId });
    expect(live.map(({ state }) => state)).toEqual(['running']);
  });

  it('asks even at level 5 when the setting is Never, ask me', async () => {
    const world = await worldOf({ level: 5, from: 'never' });
    await runScribe({ world });

    expect(world.state.ports.publications).toEqual([]);
    expect(await askCountOf({ world })).toBe(1);
  });

  it('opens at level 1 when the goal asks for a pull request', async () => {
    const world = await worldOf({
      level: 1,
      from: null,
      goal: 'Add the ledger export and open a pull request',
    });
    await runScribe({ world });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(await askCountOf({ world })).toBe(0);
  });

  it('opens at level 1 when the setting is From level 1, and asks one level below a higher one', async () => {
    const opening = await worldOf({ level: 1, from: 1 });
    await runScribe({ world: opening });
    expect(opening.state.ports.publications).toHaveLength(1);

    const asking = await worldOf({ level: 3, from: 4 });
    await runScribe({ world: asking });
    expect(asking.state.ports.publications).toEqual([]);
  });

  it('keeps a stored row from pinning the pull request, the pull request row included', async () => {
    const other = await worldOf({ level: 2, from: null, stored: { dependencies: 'allow' } });
    await runScribe({ world: other });
    expect(other.state.ports.publications).toEqual([]);
    expect(await askCountOf({ world: other })).toBe(1);

    const pinned = await worldOf({ level: 2, from: null, stored: { pullRequest: 'allow' } });
    await runScribe({ world: pinned });
    expect(pinned.state.ports.publications).toEqual([]);
    expect(await askCountOf({ world: pinned })).toBe(1);
  });
});
