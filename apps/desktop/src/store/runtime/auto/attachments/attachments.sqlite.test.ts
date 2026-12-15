import { describe, expect, it } from 'vitest';
import { EMPTY_USER_FACTS, type AttachmentState } from '@goodboy/core/auto';
import {
  approveAutoArtifact,
  listResolvedAutoAttachments,
  reopenAutoAttachment,
  resolveAutoAttachments,
} from '@goodboy/db';
import { AUTO_SEED_ROOT } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type ArtifactId, type MessageAttachment, type SessionId } from '@goodboy/types';
import { readAutoTreeViews } from '../../../slices/auto-view/readAutoTreeViews';
import { readLeadPlan } from '../plan/readLeadPlan';
import { addOutboxRow } from '../testing/deliveryWorld';
import {
  autoDelegates,
  autoTurnEnds,
  autoTurnEndsWithBlock,
  childTurnEnds,
  makeRuntimeWorld,
  restartedWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

const SESSION = brandId<SessionId>({ value: 'session-harborline' });

const imageOf = (name: string): MessageAttachment => ({
  id: `attachment-${name}`,
  kind: 'image',
  fileName: `${name}.png`,
  mimeType: 'image/png',
  relPath: `attachments/${name}.png`,
  dir: '/scratch/session-harborline',
});

const BANNER = imageOf('banner');
const TOTALS = imageOf('totals');
const NAVBAR = imageOf('navbar');

const WRITER = {
  role: 'implementer',
  task: 'fix the banner overlap in ledger-core',
  reason: 'the user sent the overlap',
  mount: 'mount-ledger-core',
};

const SCOUT = { role: 'scout', task: 'find the banner callers', reason: 'read only search' };

type SayParams = {
  readonly world: RuntimeWorld;
  readonly id: string;
  readonly images: ReadonlyArray<MessageAttachment>;
};

const saysWith = ({ world, id, images }: SayParams) =>
  addOutboxRow({
    world: world.state.world,
    id,
    kind: 'user',
    payload: { kind: 'user', text: `see ${id}`, facts: EMPTY_USER_FACTS, images },
  });

const askedWith = async (images: ReadonlyArray<MessageAttachment>): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  for (const image of images) {
    await saysWith({ world, id: `outbox-user-${image.id}`, images: [image] });
  }
  await world.runtime.drive(world.treeId);
  await world.runtime.settled();
  return world;
};

const givenToFirstChild = async (world: RuntimeWorld, child: Readonly<Record<string, unknown>>) => {
  await autoDelegates({ world, spec: { children: [child] } });
  await autoTurnEnds({ world });
  return (world.state.ports.childTurns[0]?.images ?? []).map((image) => image.id);
};

const closingOf = (childAgentId: string, attrs: string) =>
  `<<outcome>>Fixed the overlap.<</outcome>>\n<<step-done id="${childAgentId}" ${attrs}>>`;

const resolvedOf = async (world: RuntimeWorld): Promise<ReadonlyArray<string>> => [
  ...(await listResolvedAutoAttachments({ db: world.state.world.db, treeId: world.treeId })),
];

describe('which images a child receives', () => {
  it('gives every open image by default, never the resolved ones', async () => {
    const world = await askedWith([BANNER, TOTALS]);
    await resolveAutoAttachments({
      db: world.state.world.db,
      treeId: world.treeId,
      attachmentIds: [BANNER.id],
      resolvedBy: 'user',
      delegationId: null,
      nowMs: 1,
    });

    expect(await givenToFirstChild(world, WRITER)).toEqual([TOTALS.id]);
  });

  it('gives exactly the images the Lead names, a resolved one included', async () => {
    const world = await askedWith([BANNER, TOTALS]);
    await resolveAutoAttachments({
      db: world.state.world.db,
      treeId: world.treeId,
      attachmentIds: [BANNER.id],
      resolvedBy: 'user',
      delegationId: null,
      nowMs: 1,
    });

    expect(await givenToFirstChild(world, { ...WRITER, attachments: ['banner.png'] })).toEqual([
      BANNER.id,
    ]);
  });
});

describe('what moves an image to resolved', () => {
  it('resolves what a writer addressed once its work ends well, and keeps the rest open', async () => {
    const world = await askedWith([BANNER, TOTALS]);
    await givenToFirstChild(world, WRITER);
    const turn = world.state.ports.childTurns[0];

    await childTurnEnds({
      world,
      index: 0,
      text: closingOf(turn?.childAgentId ?? '', 'addressed="banner.png" not_relevant="totals.png"'),
    });

    expect(await resolvedOf(world)).toEqual([BANNER.id]);
    expect(world.errors).toEqual([]);
  });

  it('keeps the state across a reload', async () => {
    const world = await askedWith([BANNER]);
    await givenToFirstChild(world, WRITER);
    const turn = world.state.ports.childTurns[0];
    await childTurnEnds({
      world,
      index: 0,
      text: closingOf(turn?.childAgentId ?? '', 'addressed="banner.png"'),
    });

    const restarted = restartedWorld({ world });
    const [view] = await readAutoTreeViews({ db: restarted.state.world.db, sessionId: SESSION });

    expect(view?.attachments).toEqual([
      { id: BANNER.id, fileName: 'banner.png', state: 'resolved' satisfies AttachmentState },
    ]);
  });

  it.each([
    ['a run that failed', { exit: 'error' as const }, 'addressed="banner.png"'],
    ['a run that was stopped', { exit: 'cancelled' as const }, 'addressed="banner.png"'],
    ['an agent that says nothing', {}, ''],
    ['an agent that says it was not relevant', {}, 'not_relevant="banner.png"'],
    ['a closing that is not ok', {}, 'verdict="not_ok" addressed="banner.png"'],
  ])('leaves the image open after %s', async (_label, overrides, attrs) => {
    const world = await askedWith([BANNER]);
    await givenToFirstChild(world, WRITER);
    const turn = world.state.ports.childTurns[0];

    await childTurnEnds({
      world,
      index: 0,
      text: closingOf(turn?.childAgentId ?? '', attrs),
      overrides,
    });

    expect(await resolvedOf(world)).toEqual([]);
  });

  it('leaves the image open after a reading role, even when it says it addressed it', async () => {
    const world = await askedWith([BANNER]);
    await givenToFirstChild(world, SCOUT);
    const turn = world.state.ports.childTurns[0];

    await childTurnEnds({
      world,
      index: 0,
      text: closingOf(turn?.childAgentId ?? '', 'addressed="banner.png"'),
    });

    expect(await resolvedOf(world)).toEqual([]);
  });

  it('lets the user mark an image done and reopen it', async () => {
    const world = await askedWith([BANNER]);
    const db = world.state.world.db;

    await resolveAutoAttachments({
      db,
      treeId: world.treeId,
      attachmentIds: [BANNER.id],
      resolvedBy: 'user',
      delegationId: null,
      nowMs: 1,
    });
    expect(await resolvedOf(world)).toEqual([BANNER.id]);

    await reopenAutoAttachment({ db, treeId: world.treeId, attachmentId: BANNER.id });
    expect(await resolvedOf(world)).toEqual([]);
    expect(await givenToFirstChild(world, WRITER)).toEqual([BANNER.id]);
  });
});

describe('an image a plan cites', () => {
  const PLAN = {
    action: 'plan',
    title: 'Banner and navbar',
    approach: 'Fix the banner as in banner.png, then the navbar as in navbar.png.',
    steps: [
      { id: '1', title: 'Banner', task: 'Fix the overlap shown in banner.png.', after: [] },
      { id: '2', title: 'Totals', task: 'Align the totals column in ledger-core.', after: ['1'] },
    ],
  };

  const approvedPlan = async (): Promise<RuntimeWorld> => {
    const world = await askedWith([BANNER, NAVBAR, TOTALS]);
    await autoTurnEndsWithBlock({ world, block: PLAN });
    const plan = await readLeadPlan({
      db: world.state.world.db,
      tree: { id: world.treeId, rootAgentId: AUTO_SEED_ROOT },
    });
    await approveAutoArtifact({
      db: world.state.world.db,
      artifactId: plan?.artifactId ?? brandId<ArtifactId>({ value: '' }),
      expectedRevision: 1,
    });
    await userSays({ world, id: 'outbox-user-go', text: 'go on' });
    return world;
  };

  it('belongs to the plan: an unrelated task no longer gets it, a step that cites it does', async () => {
    const world = await approvedPlan();
    await autoDelegates({
      world,
      spec: {
        children: [
          { ...WRITER, step: '1', title: 'Banner' },
          { ...SCOUT, step: '2', title: 'Totals' },
          { ...SCOUT, task: 'find the relay callers', title: 'Relay' },
        ],
      },
    });
    await autoTurnEnds({ world });

    const given = world.state.ports.childTurns.map(
      (turn) => turn.images?.map((image) => image.id) ?? [],
    );

    expect(given.filter((ids) => ids.includes(BANNER.id))).toEqual([[BANNER.id, TOTALS.id]]);
    expect(given.filter((ids) => !ids.includes(BANNER.id))).toEqual([[TOTALS.id], [TOTALS.id]]);
    expect(given.flat()).not.toContain(NAVBAR.id);
  });

  it('shows as planned to the user and to the Lead', async () => {
    const world = await approvedPlan();

    const [view] = await readAutoTreeViews({ db: world.state.world.db, sessionId: SESSION });

    expect(view?.attachments?.map((attachment) => [attachment.fileName, attachment.state])).toEqual(
      [
        ['banner.png', 'planned'],
        ['navbar.png', 'planned'],
        ['totals.png', 'open'],
      ],
    );
  });
});
