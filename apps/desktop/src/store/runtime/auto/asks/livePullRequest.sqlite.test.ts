import { describe, expect, it } from 'vitest';
import {
  pullRequestOfResult,
  type KnownPullRequest,
  type LeadPermissionValue,
  type PickableMount,
} from '@goodboy/core/auto';
import { listAutoDelegations, setWorkspaceValue } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { readAutoTreeViews } from '../../../slices/auto-view/readAutoTreeViews';
import { createAskAnswerer } from './createAskAnswerer';
import { leadAsksOf } from './leadAsksOf';
import { writeAutoLevel } from '../level/writeAutoLevel';
import { LEDGER_MOUNT } from '../testing/fakePorts';
import { END, START } from '../testing/publishWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const OPEN_PULL_REQUEST: KnownPullRequest = {
  number: 421,
  url: 'https://github.com/harborline/ledger-core/pull/421',
  state: 'open',
  checks: 'pending',
};

type WorldParams = {
  readonly pullRequest: LeadPermissionValue<'pullRequest'>;
  readonly known: KnownPullRequest | null;
};

const worldOf = async ({ pullRequest, known }: WorldParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, known);
  await writeAutoLevel({
    db: world.state.world.db,
    target: { sessionId: AUTO_SEED_SESSION },
    level: 3,
  });
  await setWorkspaceValue({
    db: world.state.world.db,
    workspaceId: WORKSPACE,
    key: 'reach.pullRequest',
    value: pullRequest === 'ask' ? JSON.stringify('never') : JSON.stringify(1),
  });
  await userSays({ world, id: 'outbox-user-1', text: 'update the pull request text' });
  return world;
};

const scribe = (mount: PickableMount) => ({
  role: 'scribe',
  task: 'write the pull request of the ledger export',
  reason: 'pull request text is the work of a scribe',
  mount: mount.id,
});

const scribeText = (childAgentId: string) =>
  [
    '<<pr-title>>Add the ledger export<</pr-title>>',
    '<<pr-body>>Exports the ledger as CSV.<</pr-body>>',
    `Done.\n<<step-done id="${childAgentId}">>`,
  ].join('\n');

const runScribe = async (world: RuntimeWorld) => {
  const outcome = await autoDelegates({ world, spec: { children: [scribe(LEDGER_MOUNT)] } });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  await world.runtime.settled();
  const turn = world.state.ports.childTurns[0];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  await childTurnEnds({ world, index: 0, text: scribeText(turn.childAgentId) });
};

const asksOf = async (world: RuntimeWorld) => {
  const views = await readAutoTreeViews({ db: world.state.world.db, sessionId: AUTO_SEED_SESSION });
  return views.flatMap((view) => leadAsksOf({ view }));
};

const recordOf = async (world: RuntimeWorld) => {
  const delegations = await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId });
  return pullRequestOfResult({ result: delegations[0]?.result });
};

describe('a mount that already has an open pull request', () => {
  it('raises no open the pull request ask and updates the open one', async () => {
    const world = await worldOf({ pullRequest: 'ask', known: OPEN_PULL_REQUEST });
    await runScribe(world);

    expect(await asksOf(world)).toEqual([]);
    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.publications[0]).toMatchObject({
      mountId: LEDGER_MOUNT.id,
      sha: null,
    });
    expect(await recordOf(world)).toMatchObject({ state: 'opened', number: 421 });
  });

  it('still asks when the mount has no open pull request', async () => {
    const world = await worldOf({ pullRequest: 'ask', known: null });
    await runScribe(world);

    expect(await asksOf(world)).toHaveLength(1);
    expect(world.state.ports.publications).toEqual([]);
    expect(await recordOf(world)).toMatchObject({ state: 'awaiting_confirm' });
  });

  it('gives the Lead one line with the number, the state and the checks', async () => {
    const world = await worldOf({ pullRequest: 'ask', known: OPEN_PULL_REQUEST });

    const text = world.state.ports.autoTurns.at(-1)?.text ?? '';
    expect(text).toContain('PULL REQUEST ALREADY OPEN: mount-ledger-core (ledger-core): #421 open');
    expect(text).toContain('checks pending');
  });

  it('gives the Lead no pull request line when none is open', async () => {
    const world = await worldOf({ pullRequest: 'ask', known: null });

    expect(world.state.ports.autoTurns.at(-1)?.text ?? '').not.toContain('PULL REQUEST ALREADY');
  });
});

describe('an answer to an ask', () => {
  it('goes back to the Lead as a message of its own', async () => {
    const world = await worldOf({ pullRequest: 'ask', known: null });
    await runScribe(world);
    const [ask] = await asksOf(world);
    if (ask === undefined) {
      throw new Error('an ask was expected');
    }
    await autoTurnEnds({ world });
    const turnsBefore = world.state.ports.autoTurns.length;

    const answered = await createAskAnswerer({ runtimeOf: () => world.runtime })({
      askId: ask.id,
      answer: 'decline',
    });
    await world.runtime.settled();

    expect(answered).toBe('declined');
    expect(world.state.ports.autoTurns.length).toBe(turnsBefore + 1);
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(
      'The user declined opening the pull request for mount-ledger-core.',
    );
  });
});
