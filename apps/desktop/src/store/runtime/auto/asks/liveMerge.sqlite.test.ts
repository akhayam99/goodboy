import { describe, expect, it } from 'vitest';
import { type KnownPullRequest, type MergeReachSetting } from '@goodboy/core/auto';
import { setWorkspaceValue } from '@goodboy/db';
import { brandId, type WorkspaceId } from '@goodboy/types';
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
import { AUTO_MERGE_ON } from './runAutoMergeNoteOf';
import { AUTO_MERGE_REFUSED } from './runMergeOf';
import { MERGE_ASKED } from './runMergeResultOf';

const WORKSPACE = brandId<WorkspaceId>({ value: 'workspace-harborline' });
const URL = 'https://github.com/harborline/ledger-core/pull/421';
const OPEN_PULL_REQUEST: KnownPullRequest = {
  number: 421,
  url: URL,
  state: 'open',
  checks: 'pending',
};

type WorldParams = {
  readonly reach: MergeReachSetting | null;
};

const worldOf = async ({ reach }: WorldParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  world.state.ports.setKnownPullRequest(LEDGER_MOUNT.id, OPEN_PULL_REQUEST);
  if (reach !== null) {
    await setWorkspaceValue({
      db: world.state.world.db,
      workspaceId: WORKSPACE,
      key: 'reach.merging',
      value: JSON.stringify(reach),
    });
  }
  await userSays({ world, id: 'outbox-user-1', text: 'update the pull request text' });
  return world;
};

const scribeText = (childAgentId: string) =>
  [
    '<<pr-title>>Add the ledger export<</pr-title>>',
    '<<pr-body>>Exports the ledger as CSV.<</pr-body>>',
    `Done.\n<<step-done id="${childAgentId}">>`,
  ].join('\n');

type RunParams = {
  readonly world: RuntimeWorld;
  readonly isMergeAsked: boolean;
};

const runScribe = async ({ world, isMergeAsked }: RunParams): Promise<void> => {
  const outcome = await autoDelegates({
    world,
    spec: {
      children: [
        {
          role: 'scribe',
          task: 'write the pull request of the ledger export',
          reason: 'pull request text is the work of a scribe',
          mount: LEDGER_MOUNT.id,
          ...(isMergeAsked && { merge: true }),
        },
      ],
    },
  });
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

const lastLeadText = (world: RuntimeWorld): string =>
  world.state.ports.autoTurns.at(-1)?.text ?? '';

describe('a scribe that updates a pull request which is already open', () => {
  it('reports the merge refusal of the workspace to the Lead', async () => {
    const world = await worldOf({ reach: { merging: 'never', method: 'squash' } });
    await runScribe({ world, isMergeAsked: true });

    expect(world.state.ports.autoMerges).toEqual([]);
    expect(lastLeadText(world)).toContain(AUTO_MERGE_REFUSED);
  });

  it('asks about the open pull request when no merging choice was saved', async () => {
    const world = await worldOf({ reach: null });
    world.state.ports.setPublications([
      { kind: 'opened', number: 421, url: URL, headSha: 'head-from-host', isKept: false },
    ]);
    await runScribe({ world, isMergeAsked: true });

    expect(world.state.ports.autoMerges).toEqual([]);
    expect(lastLeadText(world)).toContain(MERGE_ASKED);
  });

  it('turns on the host auto-merge against the head the host reported', async () => {
    const world = await worldOf({ reach: { merging: 'goal', method: 'rebase' } });
    world.state.ports.setPublications([
      { kind: 'opened', number: 421, url: URL, headSha: 'head-from-host', isKept: false },
    ]);
    await runScribe({ world, isMergeAsked: true });

    expect(world.state.ports.autoMerges).toEqual([
      expect.objectContaining({ number: 421, method: 'rebase', sha: 'head-from-host' }),
    ]);
    expect(lastLeadText(world)).toContain(AUTO_MERGE_ON);
  });

  it('refuses to turn on auto-merge when the host did not report the head', async () => {
    const world = await worldOf({ reach: { merging: 'goal', method: 'rebase' } });
    world.state.ports.setPublications([{ kind: 'opened', number: 421, url: URL, headSha: null }]);
    await runScribe({ world, isMergeAsked: true });

    expect(world.state.ports.autoMerges).toEqual([]);
    expect(lastLeadText(world)).toContain('did not report the head');
  });

  it('says the text was kept, never up to date, when a person edited it', async () => {
    const world = await worldOf({ reach: null });
    world.state.ports.setPublications([
      { kind: 'opened', number: 421, url: URL, headSha: 'head-from-host', isKept: true },
    ]);
    await runScribe({ world, isMergeAsked: false });

    expect(lastLeadText(world)).toContain('kept because a person edited it');
    expect(lastLeadText(world)).not.toContain('up to date');
  });
});
