import { describe, expect, it } from 'vitest';
import { hostActionKeyOf } from '@goodboy/core/auto';
import { listAutoDelegations, setWorkspaceValue } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { userSays } from '../testing/runtimeWorld';
import { LEDGER_MOUNT } from '../testing/fakePorts';
import { END, START } from '../testing/publishWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const THREAD = 'PRRT_kwDOledger1';

const worldOf = async (): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  await setWorkspaceValue({
    db: world.state.world.db,
    workspaceId: WORKSPACE,
    key: 'reach.pullRequest',
    value: JSON.stringify('never'),
  });
  await userSays({ world, id: 'outbox-user-1', text: 'answer the review of the ledger export' });
  return world;
};

type RunParams = {
  readonly world: RuntimeWorld;
  readonly text: (childAgentId: string) => string;
};

const runScribe = async ({ world, text }: RunParams): Promise<void> => {
  const outcome = await autoDelegates({
    world,
    spec: {
      children: [
        {
          role: 'scribe',
          task: 'answer the review thread of the ledger export',
          reason: 'comments and replies are the work of a scribe',
          mount: LEDGER_MOUNT.id,
        },
      ],
    },
  });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  const turn = world.state.ports.childTurns[0];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  world.state.world.clock.advance({ ms: 1_000 });
  await childTurnEnds({ world, index: 0, text: text(turn.childAgentId) });
};

const hostOnly = (childAgentId: string): string =>
  [
    '<<pr-comment>>The export is ready.<</pr-comment>>',
    `<<thread-reply id="${THREAD}">>Fixed in the last commit.<</thread-reply>>`,
    `<<thread-resolve id="${THREAD}">><</thread-resolve>>`,
    `Done.\n<<step-done id="${childAgentId}">>`,
  ].join('\n');

const delegationsOf = (world: RuntimeWorld) =>
  listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });

describe('a scribe that finishes with host actions only', () => {
  it('publishes each action through the host port and completes without a pull request text', async () => {
    const world = await worldOf();
    await runScribe({ world, text: hostOnly });

    const { hostActions, publications } = world.state.ports;
    expect(hostActions.map((call) => call.action.kind)).toEqual(['comment', 'reply', 'resolve']);
    expect(hostActions.every((call) => call.mountId === LEDGER_MOUNT.id)).toBe(true);
    expect(publications).toEqual([]);
    expect((await delegationsOf(world))[0]?.outcome).toBe('completed');
  });

  it('keys each action by the tree, the target and the body', async () => {
    const world = await worldOf();
    await runScribe({ world, text: hostOnly });

    const [comment] = world.state.ports.hostActions;
    expect(comment?.key).toBe(
      hostActionKeyOf({
        treeId: world.treeId,
        action: { kind: 'comment', body: 'The export is ready.' },
      }),
    );
  });

  it('tells the Lead what each action did', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(({ action }) => ({
      kind: action.kind === 'resolve' ? 'already' : 'done',
      line: `${action.kind} outcome`,
    }));
    await runScribe({ world, text: hostOnly });

    const [delegation] = await delegationsOf(world);
    const said = JSON.stringify(delegation?.result);
    expect(said).toContain('comment outcome');
    expect(said).toContain('resolve outcome');
  });

  it('fails the delegation when an action is unsupported, never silently', async () => {
    const world = await worldOf();
    world.state.ports.setHostActionOutcome(({ action }) => ({
      kind: 'unsupported',
      line: `Did not ${action.kind}: gitlab has no publisher for it yet`,
    }));
    await runScribe({ world, text: hostOnly });

    const [delegation] = await delegationsOf(world);
    expect(delegation?.outcome).toBe('failed');
    expect(JSON.stringify(delegation)).toContain('gitlab has no publisher');
  });

  it('tells the Lead how many actions past the cap of a turn were not published', async () => {
    const world = await worldOf();
    const many = (childAgentId: string): string =>
      [
        ...Array.from(
          { length: 25 },
          (_, index) => `<<thread-resolve id="PRRT_kwDOledger${index}">><</thread-resolve>>`,
        ),
        `Done.\n<<step-done id="${childAgentId}">>`,
      ].join('\n');
    await runScribe({ world, text: many });

    expect(world.state.ports.hostActions).toHaveLength(20);
    const [delegation] = await delegationsOf(world);
    expect(delegation?.outcome).toBe('completed');
    expect(JSON.stringify(delegation?.result)).toContain(
      '5 more marked actions were not published: at most 20 run in one turn. Hand the rest to a scribe',
    );
  });
});
