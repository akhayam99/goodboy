import { describe, expect, it } from 'vitest';
import { publishOfResult, pullRequestOfResult, type MergeReachSetting } from '@goodboy/core/auto';
import { listAutoDelegations, setWorkspaceValue } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type WorkspaceId } from '@goodboy/types';
import { readAutoTreeViews } from '../../../slices/auto-view/readAutoTreeViews';
import type { AskAnswer, AskAnswerResult } from '../../../../features/auto/askAnswerPort';
import { LEDGER_MOUNT } from '../testing/fakePorts';
import { stopTree } from '../stopTree';
import { END, implementer, LEDGER_PUSH, START } from '../testing/publishWorld';
import {
  autoCommand,
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  restartedWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';
import { createAskAnswerer } from './createAskAnswerer';
import { leadAsksOf, type LeadAsk } from './leadAsksOf';
import {
  AUTO_MERGE_ON,
  MERGE_ASKED,
  MERGE_SAID_NO,
  MERGE_WAS_OFF,
} from './mergeHold/mergeMessageOf';
import { AUTO_MERGE_REFUSED } from './runMergeOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const URL = 'https://github.com/harborline/ledger-core/pull/421';

type WorldParams = {
  readonly reach?: MergeReachSetting;
  readonly pullRequest?: 'ask' | 'allow';
  readonly goal?: string;
};

const worldOf = async ({
  reach,
  pullRequest = 'allow',
  goal = 'ship the ledger export and merge it',
}: WorldParams = {}): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  const { db } = world.state.world;
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  if (reach !== undefined) {
    await setWorkspaceValue({
      db,
      workspaceId: WORKSPACE,
      key: 'reach.merging',
      value: JSON.stringify(reach),
    });
  }
  await setWorkspaceValue({
    db,
    workspaceId: WORKSPACE,
    key: 'reach.pullRequest',
    value: JSON.stringify(pullRequest === 'ask' ? 'never' : 1),
  });
  await userSays({ world, id: 'outbox-user-1', text: goal });
  return world;
};

const scribeText = (childAgentId: string) =>
  [
    '<<pr-title>>Add the ledger export<</pr-title>>',
    '<<pr-body>>Exports the ledger as CSV.<</pr-body>>',
    `Done.\n<<step-done id="${childAgentId}">>`,
  ].join('\n');

type ScribeParams = {
  readonly world: RuntimeWorld;
  readonly index?: number;
};

const runScribe = async ({ world, index = 0 }: ScribeParams): Promise<void> => {
  const outcome = await autoDelegates({
    world,
    spec: {
      children: [
        {
          role: 'scribe',
          task: `write the pull request of the ledger export, round ${index + 1}`,
          reason: 'pull request text is the work of a scribe',
          mount: LEDGER_MOUNT.id,
          merge: true,
        },
      ],
    },
  });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  await world.runtime.settled();
  const turn = world.state.ports.childTurns[index];
  if (turn === undefined) {
    throw new Error('a child was expected');
  }
  world.state.world.clock.advance({ ms: 1_000 });
  await childTurnEnds({ world, index, text: scribeText(turn.childAgentId) });
};

const runAgainOnLive = async (world: RuntimeWorld): Promise<void> => {
  world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, {
    number: 421,
    url: URL,
    state: 'open',
    checks: 'pending',
  });
  world.state.ports.setPublications([
    { kind: 'opened', number: 421, url: URL, headSha: 'head-two', isKept: false },
  ]);
  await runScribe({ world, index: 1 });
};

const NEXT = 'def456';

type PushParams = {
  readonly world: RuntimeWorld;
  readonly index?: number;
};

const pushNextCommit = async ({ world, index = 1 }: PushParams): Promise<void> => {
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [
    END,
    { head: NEXT, entries: [], isPartial: false },
  ]);
  const outcome = await autoDelegates({ world, spec: { children: [implementer(LEDGER_PUSH)] } });
  if (!outcome.isOk) {
    throw new Error(`the delegate was refused: ${outcome.error ?? ''}`);
  }
  await autoTurnEnds({ world });
  await world.runtime.settled();
  const turn = world.state.ports.childTurns[index];
  await childTurnEnds({
    world,
    index,
    text: `Done.\n<<step-done id="${turn?.childAgentId ?? ''}">>`,
  });
  const push = (await asksOf(world)).find((ask) => ask.kind === 'push');
  if (push !== undefined) {
    await answerIt({ world, answer: 'allow', askId: push.id });
  }
  await world.runtime.settled();
};

const mergeAsksOf = async (world: RuntimeWorld): Promise<ReadonlyArray<LeadAsk>> =>
  (await asksOf(world)).filter((ask) => ask.kind === 'merge');

const asksOf = async (world: RuntimeWorld): Promise<ReadonlyArray<LeadAsk>> => {
  const views = await readAutoTreeViews({
    db: world.state.world.db,
    sessionId: AUTO_SEED_SESSION,
  });
  return views.flatMap((view) => leadAsksOf({ view }));
};

type AnswerParams = {
  readonly world: RuntimeWorld;
  readonly answer: AskAnswer;
  readonly askId?: string;
};

const answerIt = async ({ world, answer, askId }: AnswerParams): Promise<AskAnswerResult> => {
  const id = askId ?? (await asksOf(world))[0]?.id;
  if (id === undefined) {
    throw new Error('an ask was expected');
  }
  return createAskAnswerer({ runtimeOf: () => world.runtime })({ askId: id, answer });
};

const recordsOf = async (world: RuntimeWorld) =>
  (await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })).map(
    (delegation) => pullRequestOfResult({ result: delegation.result }),
  );

const leadTexts = (world: RuntimeWorld): string =>
  world.state.ports.autoTurns.map((turn) => turn.text).join('\n');

describe('a goal that asks for a merge in a workspace that never chose', () => {
  it('opens the pull request ready for review and asks once, merging nothing', async () => {
    const world = await worldOf();
    await runScribe({ world });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.publications[0]?.isDraft).toBe(false);
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(await asksOf(world)).toEqual([
      expect.objectContaining({ kind: 'merge', subject: '#421' }),
    ]);
    expect(leadTexts(world)).toContain(MERGE_ASKED);
  });

  it('turns on the auto-merge of the opened commit after a yes, and tells the Lead', async () => {
    const world = await worldOf();
    await runScribe({ world });

    expect(await answerIt({ world, answer: 'allow' })).toBe('allowed');

    expect(world.state.ports.autoMerges).toEqual([
      expect.objectContaining({
        mountId: LEDGER_MOUNT.id,
        number: 421,
        method: 'squash',
        sha: world.state.ports.publications[0]?.sha,
      }),
    ]);
    expect((await recordsOf(world))[0]).toMatchObject({
      state: 'opened',
      message: AUTO_MERGE_ON,
      merge: { state: 'on' },
    });
    expect(await asksOf(world)).toEqual([]);
    await autoTurnEnds({ world });
    await world.runtime.settled();
    expect(leadTexts(world)).toContain('The user said yes: pull request #421 merges');
  });

  it('leaves the pull request open after a no, and never asks for it again', async () => {
    const world = await worldOf();
    await runScribe({ world });

    expect(await answerIt({ world, answer: 'decline' })).toBe('declined');
    await runAgainOnLive(world);

    expect(world.state.ports.autoMerges).toEqual([]);
    expect(await asksOf(world)).toEqual([]);
    await autoTurnEnds({ world });
    await world.runtime.settled();
    expect(leadTexts(world)).toContain(MERGE_SAID_NO);
  });

  it('takes a yes back and asks again before the run pushes a newer commit', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    await pushNextCommit({ world });

    expect(world.state.ports.autoMergesOff).toEqual([
      expect.objectContaining({
        sessionId: AUTO_SEED_SESSION,
        mountId: LEDGER_MOUNT.id,
        number: 421,
      }),
    ]);
    expect(world.state.ports.pushes.at(-1)?.sha).toBe(NEXT);
    expect(world.state.ports.autoMerges).toHaveLength(1);
    expect(await mergeAsksOf(world)).toHaveLength(1);

    expect(await answerIt({ world, answer: 'allow' })).toBe('allowed');
    expect(world.state.ports.autoMerges.at(-1)?.sha).toBe(NEXT);
  });

  it('moves an unanswered ask to the commit the run pushes, so a yes names what is online', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [first] = await mergeAsksOf(world);
    await pushNextCommit({ world });

    const [moved] = await mergeAsksOf(world);
    expect(moved?.id).toContain(NEXT);
    expect(world.state.ports.autoMergesOff).toEqual([]);
    expect(await answerIt({ world, answer: 'allow', askId: first?.id ?? '' })).toBe('settled');
    expect(await answerIt({ world, answer: 'allow', askId: moved?.id ?? '' })).toBe('allowed');
    expect(world.state.ports.autoMerges.map(({ sha }) => sha)).toEqual([NEXT]);
  });

  it('pushes nothing when the older yes cannot be taken back', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    const pushed = world.state.ports.pushes.length;
    world.state.ports.setAutoMergeReadFailure(new Error('GitHub did not answer.'));
    await pushNextCommit({ world });

    expect(world.state.ports.pushes).toHaveLength(pushed);
    expect(await mergeAsksOf(world)).toEqual([]);
    const publishes = (
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })
    ).map((delegation) => publishOfResult({ result: delegation.result }));
    expect(publishes.at(-1)).toMatchObject({ state: 'failed', isRetryable: true });
    expect(publishes.at(-1)?.message).toContain('GitHub did not answer.');
  });

  it('does not ask again once you turned the auto-merge off yourself', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    world.state.ports.setAutoMergeNow({ isOn: false, enabledAt: null });
    await pushNextCommit({ world });

    expect(world.state.ports.pushes.at(-1)?.sha).toBe(NEXT);
    expect(await mergeAsksOf(world)).toEqual([]);
    expect((await recordsOf(world))[0]).toMatchObject({
      message: MERGE_WAS_OFF,
      merge: { state: 'off' },
    });
  });

  it('asks again when a Scribe finds a newer commit on the pull request you said yes to', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    await runAgainOnLive(world);

    expect(world.state.ports.autoMergesOff).toHaveLength(1);
    expect(world.state.ports.autoMerges).toHaveLength(1);
    expect(await mergeAsksOf(world)).toHaveLength(1);
    await answerIt({ world, answer: 'allow' });
    expect(world.state.ports.autoMerges.at(-1)?.sha).toBe('head-two');
  });

  it('still asks after a restart, once, and the yes works there', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [asked] = await asksOf(world);
    const restarted = restartedWorld({ world });
    await restarted.runtime.recoverAll();
    await restarted.runtime.settled();

    expect(await asksOf(restarted)).toEqual([asked]);
    expect(await answerIt({ world: restarted, answer: 'allow' })).toBe('allowed');
    expect(restarted.state.ports.autoMerges).toHaveLength(1);
    expect(await asksOf(restarted)).toEqual([]);
  });

  it('drops the ask on a stop, and a late yes merges nothing', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [asked] = await asksOf(world);
    await stopTree({ ctx: world.state.ctx, treeId: world.treeId });

    expect(await asksOf(world)).toEqual([]);
    expect(await answerIt({ world, answer: 'allow', askId: asked?.id ?? '' })).toBe('settled');
    expect(world.state.ports.autoMerges).toEqual([]);
  });

  it('replaces an ask nobody answered with the newer commit, so a late yes merges nothing old', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [first] = await asksOf(world);
    await runAgainOnLive(world);

    const asks = await asksOf(world);
    expect(asks).toHaveLength(1);
    expect(asks[0]?.id).not.toBe(first?.id);
    expect(await answerIt({ world, answer: 'allow', askId: first?.id ?? '' })).toBe('settled');
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(await answerIt({ world, answer: 'allow' })).toBe('allowed');
    expect(world.state.ports.autoMerges[0]?.sha).toBe('head-two');
  });

  it('keeps the ask and gives the reason when the host refuses, and a second yes works', async () => {
    const world = await worldOf();
    await runScribe({ world });
    world.state.ports.setAutoMergeOutcome(new Error('The branch requires no check.'));

    await expect(answerIt({ world, answer: 'allow' })).rejects.toThrow('requires no check');
    expect(await asksOf(world)).toHaveLength(1);
    expect((await recordsOf(world))[0]?.merge?.state).toBe('asked');

    world.state.ports.setAutoMergeOutcome({ kind: 'on' });
    expect(await answerIt({ world, answer: 'allow' })).toBe('allowed');
  });

  it('answers once when two windows answer together', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [ask] = await asksOf(world);
    const answer = createAskAnswerer({ runtimeOf: () => world.runtime });

    const results = await Promise.all([
      answer({ askId: ask?.id ?? '', answer: 'allow' }),
      answer({ askId: ask?.id ?? '', answer: 'decline' }),
    ]);

    expect(results).toEqual(['allowed', 'settled']);
    expect(world.state.ports.autoMerges).toHaveLength(1);
  });

  it('asks after you open a held pull request, never before', async () => {
    const world = await worldOf({ pullRequest: 'ask', goal: 'ship the ledger export' });
    await runScribe({ world });
    expect((await asksOf(world)).map((ask) => ask.kind)).toEqual(['pull_request']);

    await answerIt({ world, answer: 'allow' });

    expect((await asksOf(world)).map((ask) => ask.kind)).toEqual(['merge']);
    expect(world.state.ports.autoMerges).toEqual([]);
  });

  it('gives the reason instead of asking on a host with no auto-merge', async () => {
    const world = await worldOf();
    world.state.ports.setAutoMergeRefusal('To turn on merge when green, open it on GitLab');
    await runScribe({ world });

    expect(await asksOf(world)).toEqual([]);
    expect(leadTexts(world)).toContain('It does not merge by itself: To turn on');
  });

  it('does not ask for a pull request that is a draft on request', async () => {
    const world = await worldOf({ goal: 'open a draft PR of the ledger export and merge it' });
    await runScribe({ world });

    expect(world.state.ports.publications[0]?.isDraft).toBe(true);
    expect(await asksOf(world)).toEqual([]);
  });

  it('does not let the Lead finish while the answer is missing', async () => {
    const world = await worldOf();
    await runScribe({ world });

    const early = await autoCommand({ world, verb: 'finish', args: {} });
    expect(early.isOk).toBe(false);
    expect(JSON.stringify(early)).toContain('#421');

    await answerIt({ world, answer: 'decline' });
    expect((await autoCommand({ world, verb: 'finish', args: {} })).isOk).toBe(true);
  });
});

describe('a goal that asks for a merge in a workspace that chose', () => {
  it('refuses with the note at Never merge and asks nothing', async () => {
    const world = await worldOf({ reach: { merging: 'never', method: 'squash' } });
    await runScribe({ world });

    expect(await asksOf(world)).toEqual([]);
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(leadTexts(world)).toContain(AUTO_MERGE_REFUSED);
  });

  it('merges without asking when the goal decides', async () => {
    const world = await worldOf({ reach: { merging: 'goal', method: 'rebase' } });
    await runScribe({ world });

    expect(await asksOf(world)).toEqual([]);
    expect(world.state.ports.autoMerges).toHaveLength(1);
  });
});
