import { describe, expect, it } from 'vitest';
import { pullRequestOfResult, type MergeReachSetting } from '@goodboy/core/auto';
import { listAutoDelegations, setWorkspaceValue } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { readAutoTreeViews } from '../../slices/auto-view/readAutoTreeViews';
import { AUTO_MERGE_ON } from './asks/runAutoMergeNoteOf';
import { AUTO_MERGE_REFUSED } from './asks/runMergeOf';
import { createAskAnswerer } from './asks/createAskAnswerer';
import { leadAsksOf } from './asks/leadAsksOf';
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
  readonly reach: MergeReachSetting | null;
  readonly pullRequest?: 'ask' | 'allow';
  readonly stored?: string | null;
};

const worldOf = async ({
  reach,
  pullRequest = 'allow',
  stored = reach === null ? null : JSON.stringify(reach),
}: WorldParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  if (stored !== null) {
    await setWorkspaceValue({
      db: world.state.world.db,
      workspaceId: WORKSPACE,
      key: 'reach.merging',
      value: stored,
    });
  }
  await setWorkspaceValue({
    db: world.state.world.db,
    workspaceId: WORKSPACE,
    key: 'reach.pullRequest',
    value: pullRequest === 'ask' ? JSON.stringify('never') : JSON.stringify(1),
  });
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  return world;
};

type ScribeParams = {
  readonly isMergeAsked?: boolean;
  readonly role?: string;
};

const scribe = ({ isMergeAsked = false, role = 'scribe' }: ScribeParams) => ({
  role,
  task: 'write the pull request of the ledger export',
  reason: 'pull request text is the work of a scribe',
  mount: LEDGER_MOUNT.id,
  ...(isMergeAsked && { merge: true }),
});

const scribeText = (childAgentId: string) =>
  [
    '<<pr-title>>Add the ledger export<</pr-title>>',
    '<<pr-body>>Exports the ledger as CSV.<</pr-body>>',
    `Done.\n<<step-done id="${childAgentId}">>`,
  ].join('\n');

type RunParams = {
  readonly world: RuntimeWorld;
  readonly child: Readonly<Record<string, unknown>>;
};

const runScribe = async ({ world, child }: RunParams): Promise<void> => {
  const outcome = await autoDelegates({ world, spec: { children: [child] } });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  const turn = world.state.ports.childTurns[0];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  await childTurnEnds({ world, index: 0, text: scribeText(turn.childAgentId) });
};

const lastLeadText = (world: RuntimeWorld): string =>
  world.state.ports.autoTurns.at(-1)?.text ?? '';

describe('a pull request a run opens, by the workspace merging choice', () => {
  it('stays open for you by default when the goal did not ask to merge', async () => {
    const world = await worldOf({ reach: null });
    await runScribe({ world, child: scribe({}) });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(world.state.ports.publications[0]?.isDraft).toBe(true);
    expect(lastLeadText(world)).not.toContain(AUTO_MERGE_ON);
  });

  it.each([
    ['no choice was ever saved', null],
    ['the saved choice is unreadable', 'not json'],
    ['the saved choice is unknown', '{"merging":"always","method":"squash"}'],
    ['the saved row names no choice', '{"method":"squash"}'],
  ])('ignores the merge ask of the Lead when %s', async (_reason, stored) => {
    const world = await worldOf({ reach: null, stored });
    await runScribe({ world, child: scribe({ isMergeAsked: true }) });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(world.state.ports.publications[0]?.isDraft).toBe(true);
    expect(lastLeadText(world)).toContain(AUTO_MERGE_REFUSED);
  });

  it('does not turn on auto merge when you open a held pull request and never chose merging', async () => {
    const world = await worldOf({ reach: null, pullRequest: 'ask' });
    await runScribe({ world, child: scribe({ isMergeAsked: true }) });
    const views = await readAutoTreeViews({
      db: world.state.world.db,
      sessionId: AUTO_SEED_SESSION,
    });
    const [ask] = views.flatMap((view) => leadAsksOf({ view }));
    if (ask === undefined) {
      throw new Error('an ask was expected');
    }

    await createAskAnswerer({ runtimeOf: () => world.runtime })({
      askId: ask.id,
      answer: 'allow',
    });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(world.state.ports.publications[0]?.isDraft).toBe(true);
  });

  it('opens it ready for review and turns on the host auto merge when the goal asked for it', async () => {
    const world = await worldOf({ reach: { merging: 'goal', method: 'rebase' } });
    await runScribe({ world, child: scribe({ isMergeAsked: true }) });

    expect(world.state.ports.publications[0]?.isDraft).toBe(false);
    expect(world.state.ports.autoMerges).toEqual([
      expect.objectContaining({ mountId: LEDGER_MOUNT.id, number: 421, method: 'rebase' }),
    ]);
    expect(world.state.ports.autoMerges[0]?.sha).toBe(world.state.ports.publications[0]?.sha);
    expect(lastLeadText(world)).toContain(AUTO_MERGE_ON);
  });

  it('turns on auto merge for every pull request a run opens at Merge when green', async () => {
    const world = await worldOf({ reach: { merging: 'green', method: 'squash' } });
    await runScribe({ world, child: scribe({}) });

    expect(world.state.ports.autoMerges).toHaveLength(1);
    expect(world.state.ports.autoMerges[0]?.method).toBe('squash');
  });

  it('never merges at Never merge, even when the goal asked, and says so', async () => {
    const world = await worldOf({ reach: { merging: 'never', method: 'squash' } });
    await runScribe({ world, child: scribe({ isMergeAsked: true }) });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(world.state.ports.publications[0]?.isDraft).toBe(true);
    expect(lastLeadText(world)).toContain(AUTO_MERGE_REFUSED);
  });

  it('keeps the pull request open and names the reason when the host has no auto merge', async () => {
    const world = await worldOf({ reach: { merging: 'green', method: 'squash' } });
    world.state.ports.setAutoMergeOutcome({
      kind: 'off',
      message: 'To turn on merge when green for a merge request, open it on GitLab',
    });
    await runScribe({ world, child: scribe({}) });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(lastLeadText(world)).toContain(
      'It does not merge by itself: To turn on merge when green for a merge request, open it on GitLab',
    );
  });

  it('keeps the pull request open and names the error when turning on auto merge throws', async () => {
    const world = await worldOf({ reach: { merging: 'green', method: 'squash' } });
    world.state.ports.setAutoMergeOutcome(
      new Error('auto merge is not allowed for this repository'),
    );
    await runScribe({ world, child: scribe({}) });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(lastLeadText(world)).toContain('auto merge is not allowed for this repository');
  });

  it('turns on auto merge when you open a held pull request, and the record says so', async () => {
    const world = await worldOf({
      reach: { merging: 'goal', method: 'merge' },
      pullRequest: 'ask',
    });
    await runScribe({ world, child: scribe({ isMergeAsked: true }) });
    expect(world.state.ports.autoMerges).toEqual([]);
    const views = await readAutoTreeViews({
      db: world.state.world.db,
      sessionId: AUTO_SEED_SESSION,
    });
    const [ask] = views.flatMap((view) => leadAsksOf({ view }));
    if (ask === undefined) {
      throw new Error('an ask was expected');
    }

    await createAskAnswerer({ runtimeOf: () => world.runtime })({
      askId: ask.id,
      answer: 'allow',
    });

    expect(world.state.ports.autoMerges).toEqual([expect.objectContaining({ method: 'merge' })]);
    expect(world.state.ports.publications[0]?.isDraft).toBe(false);
    const [delegation] = await listAutoDelegations({
      db: world.state.world.db,
      treeId: world.treeId,
    });
    expect(pullRequestOfResult({ result: delegation?.result })).toMatchObject({
      state: 'opened',
      message: AUTO_MERGE_ON,
    });
  });

  it('drops a merge ask on any child but the scribe and says so', async () => {
    const world = await worldOf({ reach: null });
    const outcome = await autoDelegates({
      world,
      spec: { children: [scribe({ isMergeAsked: true, role: 'implementer' })] },
    });

    expect(outcome.isOk).toBe(true);
    expect(JSON.stringify(outcome)).toContain('was ignored because only the scribe');
  });
});
