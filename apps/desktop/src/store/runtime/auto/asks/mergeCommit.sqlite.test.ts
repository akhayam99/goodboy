import { afterEach, describe, expect, it, vi } from 'vitest';
import { publishOfResult, pullRequestOfResult, type MergeReachSetting } from '@goodboy/core/auto';
import { listAutoDelegations, setWorkspaceValue } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { readAutoTreeViews } from '../../../slices/auto-view/readAutoTreeViews';
import type { AskAnswer, AskAnswerResult } from '../../../../features/auto/askAnswerPort';
import { LEDGER_MOUNT } from '../testing/fakePorts';
import { END, implementer, LEDGER_PUSH, START } from '../testing/publishWorld';
import {
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';
import { createAskAnswerer } from './createAskAnswerer';
import { leadAsksOf, type LeadAsk } from './leadAsksOf';
import { AUTO_MERGE_ON } from './mergeHold/mergeMessageOf';
import { checkMergeHolds } from './mergeHold/checkMergeHolds';
import { treesWithMergeOf } from './mergeHold/treesWithMergeOf';
import { withMergeHeld, type PushPlace } from './mergeHold/withMergeHeld';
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

type ChooseParams = {
  readonly world: RuntimeWorld;
  readonly merging: MergeReachSetting['merging'];
};

type PushedFromParams = {
  readonly world: RuntimeWorld;
  readonly place?: Partial<PushPlace>;
  readonly push?: () => Promise<string>;
};

const pushedFrom = ({
  world,
  place = {},
  push = async () => 'pushed',
}: PushedFromParams): Promise<string> =>
  withMergeHeld({
    ctx: world.state.ctx,
    place: {
      sessionId: AUTO_SEED_SESSION,
      mountId: LEDGER_MOUNT.id,
      worktreePath: LEDGER_MOUNT.worktreePath,
      branch: LEDGER_MOUNT.branch,
      ...place,
    },
    sha: NEXT,
    push,
    isOnline: () => true,
    refused: ({ reason }) => reason,
  });

const check = async (world: RuntimeWorld): Promise<ReadonlyArray<unknown>> => {
  const { ctx } = world.state;
  return checkMergeHolds({ ctx, trees: await treesWithMergeOf({ db: ctx.db }) });
};

const OTHER_SESSION = brandId<SessionId>({ value: 'session-other' });

const choose = ({ world, merging }: ChooseParams): Promise<unknown> =>
  setWorkspaceValue({
    db: world.state.world.db,
    workspaceId: WORKSPACE,
    key: 'reach.merging',
    value: JSON.stringify({ merging, method: 'squash' }),
  });

const sayYesButLoseTheSave = async (world: RuntimeWorld): Promise<void> => {
  const { db } = world.state.world;
  const real = db.transaction.bind(db);
  const spy = vi.spyOn(db, 'transaction').mockImplementation((params) => {
    if (world.state.ports.autoMerges.length > 0) {
      spy.mockRestore();
      return Promise.reject(new Error('database is locked'));
    }
    return real(params);
  });
  await answerIt({ world, answer: 'allow' }).catch(() => undefined);
  expect(world.state.ports.autoMerges).toHaveLength(1);
  expect((await recordsOf(world))[0]?.merge?.state).toBe('turning_on');
};

afterEach(() => {
  vi.restoreAllMocks();
});

describe('a yes whose save was lost', () => {
  it('is taken back by a No, on GitHub too', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await sayYesButLoseTheSave(world);

    expect(await answerIt({ world, answer: 'decline' })).toBe('declined');
    expect(world.state.ports.autoMergesOff).toHaveLength(1);
  });

  it('is taken back before the next push', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await sayYesButLoseTheSave(world);
    await pushNextCommit({ world });

    expect(world.state.ports.pushes.at(-1)?.sha).toBe(NEXT);
    expect(world.state.ports.autoMergesOff).toHaveLength(1);
  });
});

describe('a yes counts only for its commit', () => {
  it('is taken back when the newer commit is already online', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    const { ports } = world.state;
    vi.spyOn(ports, 'readRemoteHead').mockImplementation(async ({ branch }) => ({
      kind: 'sha',
      branch: branch ?? LEDGER_MOUNT.branch,
      sha: NEXT,
    }));
    await pushNextCommit({ world });

    const publishes = (
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })
    ).map((delegation) => publishOfResult({ result: delegation.result }));
    expect(publishes.at(-1)).toMatchObject({
      sha: NEXT,
      state: expect.not.stringMatching('failed'),
    });
    expect(ports.autoMergesOff).toHaveLength(1);
  });

  it('is taken back before a force push is put back', async () => {
    const world = await worldOf();
    await runScribe({ world });
    world.state.ports.setAncestry(LEDGER_MOUNT.worktreePath ?? '', false);
    world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [
      END,
      { head: NEXT, entries: [], isPartial: false },
    ]);
    const outcome = await autoDelegates({
      world,
      spec: { children: [implementer({ ...LEDGER_PUSH, publish: 'force' })] },
    });
    expect(outcome.isOk).toBe(true);
    await autoTurnEnds({ world });
    await world.runtime.settled();
    const turn = world.state.ports.childTurns[1];
    await childTurnEnds({
      world,
      index: 1,
      text: `Done.\n<<step-done id="${turn?.childAgentId ?? ''}">>`,
    });
    const push = (await asksOf(world)).find((ask) => ask.kind === 'push');
    if (push !== undefined) {
      await answerIt({ world, answer: 'allow', askId: push.id });
    }
    await world.runtime.settled();
    const [ask] = await mergeAsksOf(world);
    expect(ask?.id).toContain(NEXT);
    expect(await answerIt({ world, answer: 'allow', askId: ask?.id ?? '' })).toBe('allowed');

    const forced = (
      await listAutoDelegations({ db: world.state.world.db, treeId: world.treeId })
    ).find((delegation) => publishOfResult({ result: delegation.result })?.mode === 'force');
    const pushes = world.state.ports.pushes.length;
    const back = await world.runtime.publish({
      act: 'put_back',
      delegationIds: forced === undefined ? [] : [forced.id],
    });
    expect(back.rows[0]?.state).toBe('put_back');
    expect(world.state.ports.pushes.length).toBeGreaterThan(pushes);
    expect(world.state.ports.autoMergesOff).toHaveLength(1);
  });

  it('is taken back when a run of another session pushes the branch', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    await pushedFrom({
      world,
      place: { sessionId: OTHER_SESSION, mountId: 'mount-of-the-other-session' },
    });
    expect(world.state.ports.autoMergesOff).toHaveLength(1);
  });
});

describe('the question of each pull request', () => {
  it('keeps its answer when another project pushes', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    await pushedFrom({
      world,
      place: { mountId: 'mount-of-another-project', worktreePath: '/work/harborline/notify-relay' },
    });
    expect(world.state.ports.autoMergesOff).toEqual([]);
    expect((await recordsOf(world))[0]?.merge?.state).toBe('on');
  });

  it('is asked when the choice is unreadable', async () => {
    const world = await worldOf();
    await setWorkspaceValue({
      db: world.state.world.db,
      workspaceId: WORKSPACE,
      key: 'reach.merging',
      value: '{broken',
    });
    await runScribe({ world });
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(await mergeAsksOf(world)).toHaveLength(1);
  });

  it('takes no yes for an old commit while a newer one is pushed', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [first] = await mergeAsksOf(world);
    const real = world.state.ports.pushBranch.bind(world.state.ports);
    let late: Promise<AskAnswerResult> | null = null;
    vi.spyOn(world.state.ports, 'pushBranch').mockImplementation(async (params) => {
      late = answerIt({ world, answer: 'allow', askId: first?.id ?? '' });
      return real(params);
    });
    await pushNextCommit({ world });
    expect(await late).toBe('settled');
    expect(world.state.ports.autoMerges).toEqual([]);
  });
});

describe('the choice of the workspace, read again each time', () => {
  it('at Never merge takes the yes back and asks nothing', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    await choose({ world, merging: 'never' });
    await pushNextCommit({ world });

    expect(world.state.ports.autoMergesOff).toHaveLength(1);
    expect(await mergeAsksOf(world)).toEqual([]);
  });

  it('at Merge when checks pass keeps auto-merge on after a push, with no question', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    await choose({ world, merging: 'green' });
    await pushNextCommit({ world });

    expect(await mergeAsksOf(world)).toEqual([]);
    expect(world.state.ports.autoMergesOff).toEqual([]);
    expect(world.state.ports.autoMergeNow().isOn).toBe(true);
  });

  it('at Never merge refuses a yes to a question that was open', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await choose({ world, merging: 'never' });

    await expect(answerIt({ world, answer: 'allow' })).rejects.toThrow('never merges now');
    expect(world.state.ports.autoMerges).toEqual([]);
    expect(await mergeAsksOf(world)).toEqual([]);
    expect((await recordsOf(world))[0]?.message).toBe(AUTO_MERGE_REFUSED);
  });

  it('at Never merge closes an open question and turns off a yes, with no push', async () => {
    const asked = await worldOf();
    await runScribe({ world: asked });
    await choose({ world: asked, merging: 'never' });
    await check(asked);
    expect(await mergeAsksOf(asked)).toEqual([]);

    const answered = await worldOf();
    await runScribe({ world: answered });
    await answerIt({ world: answered, answer: 'allow' });
    await choose({ world: answered, merging: 'never' });
    await check(answered);
    expect(answered.state.ports.autoMergesOff).toHaveLength(1);
  });
});

describe('a push that fails', () => {
  it('leaves the question on the commit that is online', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [first] = await mergeAsksOf(world);
    await answerIt({ world, answer: 'allow' });
    vi.spyOn(world.state.ports, 'pushBranch').mockResolvedValue({
      kind: 'failed',
      message: 'the hook said no',
    });
    await pushNextCommit({ world });

    expect((await mergeAsksOf(world)).map(({ id }) => id)).toEqual([first?.id]);
  });
});

describe('what GitHub really has', () => {
  it('is turned off by a Stop after a yes', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    await world.runtime.stop(world.treeId);
    await world.runtime.settled();

    expect(world.state.ports.autoMergesOff).toHaveLength(1);
    expect(world.state.ports.autoMergeNow().isOn).toBe(false);
  });

  it('is turned off after a Stop that could not reach GitHub', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    world.state.ports.setAutoMergeReadFailure(new Error('GitHub did not answer.'));
    await world.runtime.stop(world.treeId);
    await world.runtime.settled();
    expect(world.state.ports.autoMergesOff).toEqual([]);

    world.state.ports.setAutoMergeReadFailure(null);
    await check(world);
    expect(world.state.ports.autoMergesOff).toHaveLength(1);
  });

  it('keeps a lost yes for its commit once the check finds it on', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await sayYesButLoseTheSave(world);
    world.state.world.clock.advance({ ms: 121_000 });
    await check(world);

    expect((await recordsOf(world))[0]?.merge).toMatchObject({ state: 'on' });
    expect(await mergeAsksOf(world)).toEqual([]);
  });

  it('asks again when a yes never reached GitHub', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await sayYesButLoseTheSave(world);
    world.state.ports.setAutoMergeNow({ isOn: false, enabledAt: null });
    world.state.world.clock.advance({ ms: 121_000 });
    await check(world);

    expect((await recordsOf(world))[0]?.merge?.state).toBe('asked');
  });

  it('is turned off when the check sees a commit nobody said yes to', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    world.state.ports.setAutoMergeNow({ headSha: NEXT });
    await check(world);

    expect(world.state.ports.autoMergesOff).toHaveLength(1);
    expect((await mergeAsksOf(world))[0]?.id).toContain(NEXT);
  });

  it('leaves an auto-merge you turned on yourself later', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    world.state.ports.setAutoMergeNow({ enabledAt: '2026-10-08T09:00:00Z' });
    await check(world);
    await pushNextCommit({ world });

    expect(world.state.ports.autoMergesOff).toEqual([]);
  });

  it('keeps a No until GitHub answers, and says so', async () => {
    const world = await worldOf();
    await runScribe({ world });
    world.state.ports.setAutoMergeReadFailure(new Error('GitHub did not answer.'));
    await expect(answerIt({ world, answer: 'decline' })).rejects.toThrow('Your no is saved');

    world.state.ports.setAutoMergeReadFailure(null);
    await check(world);
    expect((await recordsOf(world))[0]?.merge?.state).toBe('declined');
  });

  it('closes the question of a pull request that merged or closed', async () => {
    const world = await worldOf();
    await runScribe({ world });
    world.state.ports.setAutoMergeNow({ isOpen: false });
    world.state.ports.setAutoMergeOutcome(new Error('Pull request is closed.'));

    await expect(answerIt({ world, answer: 'allow' })).rejects.toThrow('merged or closed already');
    expect(await mergeAsksOf(world)).toEqual([]);
  });
});

describe('a push by hand or a repair, outside the queue of the run', () => {
  it('takes back a yes that came while it was on its way, and asks about its commit', async () => {
    const world = await worldOf();
    await runScribe({ world });
    const [first] = await mergeAsksOf(world);
    await pushedFrom({
      world,
      push: async () => {
        await answerIt({ world, answer: 'allow', askId: first?.id ?? '' });
        return 'pushed';
      },
    });

    expect(world.state.ports.autoMerges).toHaveLength(1);
    expect(world.state.ports.autoMergeNow().isOn).toBe(false);
    expect((await mergeAsksOf(world))[0]?.id).toContain(NEXT);
  });
});

describe('a push while GitHub does not answer', () => {
  it('says you said yes, and the way out', async () => {
    const world = await worldOf();
    await runScribe({ world });
    await answerIt({ world, answer: 'allow' });
    world.state.ports.setAutoMergeReadFailure(new Error('gh is signed out'));

    const said = await pushedFrom({ world });
    expect(said).toContain('You said yes to merge an older commit of #421');
    expect(said).toContain('sign in, then push again');
    expect(said).toContain('gh is signed out');
  });

  it('never says you said yes after a No', async () => {
    const world = await worldOf();
    await runScribe({ world });
    world.state.ports.setAutoMergeReadFailure(new Error('gh is signed out'));
    await answerIt({ world, answer: 'decline' }).catch(() => undefined);

    const said = await pushedFrom({ world });
    expect(said).toContain('gh is signed out');
    expect(said).not.toContain('You said yes');
  });
});

describe('a yes that never reached GitHub', () => {
  it.each(['check', 'push'] as const)(
    'is only called on when it is, after Merge when checks pass and a %s',
    async (step) => {
      const world = await worldOf();
      await runScribe({ world });
      world.state.ports.setAutoMergeOutcome(new Error('the network is down'));
      world.state.ports.setAutoMergeReadFailure(new Error('the network is down'));
      await answerIt({ world, answer: 'allow' }).catch(() => undefined);
      world.state.ports.setAutoMergeOutcome({ kind: 'on' });
      world.state.ports.setAutoMergeReadFailure(null);
      await choose({ world, merging: 'green' });
      world.state.world.clock.advance({ ms: 180_000 });
      await (step === 'check' ? check(world) : pushedFrom({ world }));

      expect((await recordsOf(world))[0]?.message).toBe(AUTO_MERGE_ON);
      expect(world.state.ports.autoMergeNow().isOn).toBe(true);
      expect(await mergeAsksOf(world)).toEqual([]);
    },
  );
});
