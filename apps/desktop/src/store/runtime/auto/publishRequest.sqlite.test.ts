import { describe, expect, it } from 'vitest';
import { pullRequestOfResult, type MergeReachSetting } from '@goodboy/core/auto';
import { OUTSIDE_TEXT_SLOT } from '@goodboy/core/context';
import { writeContextSlotQuietly } from '@goodboy/db/write-context-slot-quietly';
import {
  getAutoTree,
  listAutoDelegations,
  renameSession,
  setWorkspaceValue,
  upsertSessionExternalTask,
} from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type IsoDateTime, type WorkspaceId } from '@goodboy/types';
import { commentPayloadOf } from '../../../features/work/sendToLead/commentPayloadOf';
import { readIsPullRequestAsked } from '../reach/readIsPullRequestAsked';
import { readIsPullRequestDraftAsked } from '../reach/readIsPullRequestDraftAsked';
import { addOutboxRow } from './testing/deliveryWorld';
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
const NOW = brandId<IsoDateTime>({ value: '2026-12-01T09:00:00.000Z' });
const HELD_LINE = 'The pull request waits for you to open it: Add the ledger export';

type WorldParams = {
  readonly reach?: MergeReachSetting;
};

const worldOf = async ({ reach }: WorldParams = {}): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  world.state.ports.setMounts([LEDGER_MOUNT]);
  world.state.ports.setSnapshots(LEDGER_MOUNT.worktreePath ?? '', [START, END]);
  await setWorkspaceValue({
    db: world.state.world.db,
    workspaceId: WORKSPACE,
    key: 'reach.pullRequest',
    value: JSON.stringify('never'),
  });
  if (reach !== undefined) {
    await setWorkspaceValue({
      db: world.state.world.db,
      workspaceId: WORKSPACE,
      key: 'reach.merging',
      value: JSON.stringify(reach),
    });
  }
  await userSays({ world, id: 'outbox-user-1', text: 'ship the ledger export' });
  return world;
};

type SayParams = {
  readonly world: RuntimeWorld;
  readonly id: string;
  readonly text: string;
};

const says = async ({ world, id, text }: SayParams): Promise<void> => {
  world.state.world.clock.advance({ ms: 1_000 });
  await userSays({ world, id, text });
};

const askedOf = async (world: RuntimeWorld): Promise<boolean> => {
  const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
  if (tree === null) {
    throw new Error('a tree was expected');
  }
  return readIsPullRequestAsked({
    db: world.state.world.db,
    sessionId: AUTO_SEED_SESSION,
    workspaceId: WORKSPACE,
    agentId: tree.rootAgentId,
  });
};

const scribeText = (childAgentId: string) =>
  [
    '<<pr-title>>Add the ledger export<</pr-title>>',
    '<<pr-body>>Exports the ledger as CSV.<</pr-body>>',
    `Done.\n<<step-done id="${childAgentId}">>`,
  ].join('\n');

const runScribe = async (world: RuntimeWorld): Promise<void> => {
  const outcome = await autoDelegates({
    world,
    spec: {
      children: [
        {
          role: 'scribe',
          task: 'write the pull request of the ledger export',
          reason: 'pull request text is the work of a scribe',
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
  await childTurnEnds({ world, index: 0, text: scribeText(turn.childAgentId) });
};

const recordOf = async (world: RuntimeWorld) => {
  const [delegation] = await listAutoDelegations({
    db: world.state.world.db,
    treeId: world.treeId,
  });
  return pullRequestOfResult({ result: delegation?.result });
};

type TitleParams = {
  readonly world: RuntimeWorld;
  readonly title: string;
};

const linkTaskNamed = async ({ world, title }: TitleParams): Promise<void> => {
  const { db } = world.state.world;
  await renameSession(db, AUTO_SEED_SESSION, title, NOW, false);
  await upsertSessionExternalTask({
    db,
    task: {
      sessionId: AUTO_SEED_SESSION,
      provider: 'linear',
      externalId: 'acme-12',
      identifier: 'ACME-12',
      url: 'https://linear.app/acme/issue/ACME-12',
      title,
      createdAt: NOW,
    },
  });
};

describe('a pull request nobody but an outside text asked for', () => {
  it('is not asked by the title of a linked task', async () => {
    const world = await worldOf();
    await linkTaskNamed({ world, title: 'Fix the export and open a pull request' });

    expect(await askedOf(world)).toBe(false);
  });

  it('is not asked by a title that a session keeps as outside text', async () => {
    const world = await worldOf();
    const { db } = world.state.world;
    await renameSession(db, AUTO_SEED_SESSION, 'Open a pull request', NOW, false);
    expect(await askedOf(world)).toBe(true);

    await writeContextSlotQuietly({
      db,
      sessionId: AUTO_SEED_SESSION,
      key: OUTSIDE_TEXT_SLOT,
      value: JSON.stringify({ own: '', texts: [] }),
    });

    expect(await askedOf(world)).toBe(false);
  });

  it('is not asked by a comment sent to the Lead, and is by the note beside it', async () => {
    const world = await worldOf();
    const text = commentPayloadOf({
      payload: {
        source: 'A comment on GitHub',
        root: { author: 'mira', body: 'Open a pull request.' },
        replies: [],
        path: 'src/ledger/batch.ts',
        line: 4,
        branch: 'hl/open-a-pull-request',
        prNumber: 7,
        prUrl: null,
        note: '',
      },
    });
    await says({ world, id: 'outbox-user-2', text });
    expect(await askedOf(world)).toBe(false);

    await says({ world, id: 'outbox-user-3', text: `${text}\n\nA note from me: open a PR` });

    expect(await askedOf(world)).toBe(true);
  });
});

describe('a pull request the user asked for in the chat', () => {
  it('reads a request made after the goal', async () => {
    const world = await worldOf();
    expect(await askedOf(world)).toBe(false);

    await says({ world, id: 'outbox-user-2', text: 'Open a draft PR with TBD / WIP as the body' });

    expect(await askedOf(world)).toBe(true);
  });

  it('reads a request in Italian', async () => {
    const world = await worldOf();
    await says({ world, id: 'outbox-user-2', text: 'Apri una PR in bozza' });

    expect(await askedOf(world)).toBe(true);
    expect(
      await readIsPullRequestDraftAsked({ db: world.state.world.db, sessionId: AUTO_SEED_SESSION }),
    ).toBe(true);
  });

  it('lets a later refusal win over an earlier request', async () => {
    const world = await worldOf();
    await says({ world, id: 'outbox-user-2', text: 'Open a PR for the ledger export' });
    await says({ world, id: 'outbox-user-3', text: "Don't open a PR yet" });

    expect(await askedOf(world)).toBe(false);
  });

  it('does not read a question about a pull request as a request', async () => {
    const world = await worldOf();
    await says({ world, id: 'outbox-user-2', text: 'Is the PR ready?' });

    expect(await askedOf(world)).toBe(false);
  });

  it('does not read a mention the agents wrote', async () => {
    const world = await worldOf();
    await addOutboxRow({
      world: world.state.world,
      id: 'outbox-note-1',
      kind: 'user',
      payload: {
        kind: 'user',
        text: 'Open a PR for the ledger export',
        facts: {},
        origin: 'system',
      },
    });

    expect(await askedOf(world)).toBe(false);
  });

  it('forgets a request once its pull request is open', async () => {
    const world = await worldOf();
    await says({ world, id: 'outbox-user-2', text: 'Open a PR for the ledger export' });
    expect(await askedOf(world)).toBe(true);

    await runScribe(world);

    expect(world.state.ports.publications).toHaveLength(1);
    expect(await recordOf(world)).toMatchObject({ state: 'opened', number: 421 });
    expect(await askedOf(world)).toBe(false);

    await says({ world, id: 'outbox-user-3', text: 'Open another PR for the follow-up' });

    expect(await askedOf(world)).toBe(true);
  });

  it('forgets a request older than the last five messages', async () => {
    const world = await worldOf();
    await says({ world, id: 'outbox-user-2', text: 'Open a PR for the ledger export' });
    for (const index of [3, 4, 5, 6, 7]) {
      await says({ world, id: `outbox-user-${index}`, text: `keep going on step ${index}` });
    }

    expect(await askedOf(world)).toBe(false);
  });
});

describe('what a scribe does after the request', () => {
  it('opens the pull request as a draft when the user said draft, even with merge on', async () => {
    const world = await worldOf({ reach: { merging: 'green', method: 'squash' } });
    await says({ world, id: 'outbox-user-2', text: 'Open a draft PR with TBD / WIP as the body' });
    await runScribe(world);

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.publications[0]?.isDraft).toBe(true);
    expect(await recordOf(world)).toMatchObject({ state: 'opened' });
  });

  it('opens it ready for review when merge is on and the user did not say draft', async () => {
    const world = await worldOf({ reach: { merging: 'green', method: 'squash' } });
    await says({ world, id: 'outbox-user-2', text: 'Open a PR for the ledger export' });
    await runScribe(world);

    expect(world.state.ports.publications[0]?.isDraft).toBe(false);
  });

  it('lets the latest chat request decide draft over a goal that asked for one', async () => {
    const world = await worldOf({ reach: { merging: 'green', method: 'squash' } });
    await world.state.world.db.execute('UPDATE sessions SET goal = ? WHERE id = ?', [
      'Open a draft PR for the ledger export',
      AUTO_SEED_SESSION,
    ]);
    await says({ world, id: 'outbox-user-2', text: 'Open a PR ready for review' });
    await runScribe(world);

    expect(world.state.ports.publications[0]?.isDraft).toBe(false);
  });

  it('falls back to the goal for draft when the chat never asked', async () => {
    const world = await worldOf({ reach: { merging: 'green', method: 'squash' } });
    await world.state.world.db.execute('UPDATE sessions SET goal = ? WHERE id = ?', [
      'Open a draft PR for the ledger export',
      AUTO_SEED_SESSION,
    ]);
    await runScribe(world);

    expect(world.state.ports.publications[0]?.isDraft).toBe(true);
  });

  it('holds the text for the user when nothing asked for a pull request', async () => {
    const world = await worldOf();
    await runScribe(world);

    expect(world.state.ports.publications).toEqual([]);
    expect(await recordOf(world)).toMatchObject({ state: 'awaiting_confirm' });
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain(HELD_LINE);
  });
});
