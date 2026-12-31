import { describe, expect, it } from 'vitest';
import {
  isRefusalPayload,
  serializeGuideRecord,
  startGuideRecord,
  type PickableMount,
} from '@goodboy/core/auto';
import { getAutoTree, listAutoOutbox, setWorkspacePermissionDefault } from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type ClaudePermissionMode, type WorkspaceId } from '@goodboy/types';
import type { ApplyLeadEditOutcome } from '../ports';
import { HARBORLINE_PLACE, NOTIFY_MOUNT } from '../testing/fakePorts';
import {
  autoTurnEndsWithBlock,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from '../testing/runtimeWorld';

type EditPart = Readonly<{ file: string; old: string; new: string }>;

const FIX: EditPart = { file: 'README.md', old: 'recieve', new: 'receive' };

const editBlock = (edits: ReadonlyArray<EditPart>, mount: string | null = 'notify-relay') => ({
  action: 'edit',
  ...(mount === null ? {} : { mount }),
  message: 'docs: fix receive',
  edits,
});

type TurnParams = {
  readonly edits: ReadonlyArray<EditPart>;
  readonly outcome?: ApplyLeadEditOutcome;
  readonly mount?: string | null;
  readonly workspaceMode?: ClaudePermissionMode;
  readonly mounts?: ReadonlyArray<PickableMount>;
};

const HARBORLINE = brandId<WorkspaceId>({ value: 'workspace-harborline' });

const editTurn = async ({
  edits,
  outcome,
  mount,
  workspaceMode,
  mounts,
}: TurnParams): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld({ capUsd: 10 });
  if (workspaceMode !== undefined) {
    await setWorkspacePermissionDefault({
      db: world.state.world.db,
      id: HARBORLINE,
      mode: workspaceMode,
    });
  }
  if (mounts !== undefined) {
    world.state.ports.setMounts(mounts);
  }
  if (outcome !== undefined) {
    world.state.ports.setLeadEditOutcome(outcome);
  }
  await userSays({ world, id: 'outbox-user-1', text: 'fix the receive typo in the README' });
  await autoTurnEndsWithBlock({ world, block: editBlock(edits, mount) });
  return world;
};

const refusalsOf = async (world: RuntimeWorld) =>
  (await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId }))
    .filter((row) => row.kind === 'refusal')
    .flatMap((row) => (isRefusalPayload(row.payload) ? [row.payload] : []));

const setGuideCheck = async (world: RuntimeWorld, check: 'pending' | 'held'): Promise<void> => {
  const guide = serializeGuideRecord({
    guide: {
      ...startGuideRecord({
        workflowId: 'wf-harborline-release',
        name: 'Harborline release',
        entryCheck: 'Run the export ten times.',
        stopRule: '',
        suggestion: null,
        isOrderKept: false,
        steps: [],
        choices: [],
        isUnderway: false,
      }),
      check,
    },
  });
  await world.state.world.db.execute('UPDATE auto_trees SET guide = ? WHERE id = ?', [
    guide,
    world.treeId,
  ]);
};

const fileLines = (count: number): string =>
  Array.from({ length: count }, (_, index) => `line ${index}`).join('\n');

describe('the edit action of the block', () => {
  it('applies the edit on the mount it names and notes it as a card', async () => {
    const world = await editTurn({ edits: [FIX] });

    const calls = world.state.ports.leadEditCalls;
    expect(calls).toHaveLength(1);
    expect(calls[0]).toMatchObject({
      sessionId: AUTO_SEED_SESSION,
      mountId: NOTIFY_MOUNT.id,
      mountRevision: NOTIFY_MOUNT.revision,
      worktreePath: NOTIFY_MOUNT.worktreePath,
      branch: NOTIFY_MOUNT.branch,
      message: 'docs: fix receive',
      edits: [{ file: 'README.md', oldText: 'recieve', newText: 'receive' }],
    });
    expect(world.state.ports.leadEditNotes).toHaveLength(1);
    expect(world.state.ports.leadEditNotes[0]).toMatchObject({
      mountId: NOTIFY_MOUNT.id,
      summary: 'docs: fix receive',
      applied: { sha: 'a1f3c9e', parentSha: 'b2e4d8f' },
    });
    expect(await refusalsOf(world)).toEqual([]);
    expect(world.errors).toEqual([]);
  });

  it('writes nothing in a folder, by its name or as the only place, and asks nobody', async () => {
    const named = await editTurn({
      edits: [FIX],
      mount: 'harborline',
      mounts: [HARBORLINE_PLACE, NOTIFY_MOUNT],
    });
    const only = await editTurn({ edits: [FIX], mount: null, mounts: [HARBORLINE_PLACE] });

    for (const world of [named, only]) {
      expect(world.state.ports.leadEditCalls).toEqual([]);
      const [refusal] = await refusalsOf(world);
      expect(refusal).toMatchObject({ action: 'edit', code: 'edit_refused' });
      expect(refusal?.text).toContain('That project works in its folder');
    }
  });

  it('writes nothing when new sessions are Read only', async () => {
    const world = await editTurn({ edits: [FIX], workspaceMode: 'plan' });

    expect(world.state.ports.leadEditCalls).toEqual([]);
    expect((await refusalsOf(world))[0]).toMatchObject({ action: 'edit', code: 'edit_refused' });
  });

  it('counts an applied edit as progress and starts no agent', async () => {
    const world = await editTurn({ edits: [FIX] });

    const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
    expect(tree).toMatchObject({ noProgressStreak: 0, phase: 'answering' });
    expect(world.state.ports.ensuredChildren).toEqual([]);
  });

  it('refuses a fourth file before it touches anything', async () => {
    const edits = ['a.md', 'b.md', 'c.md', 'd.md'].map((file) => ({ ...FIX, file }));

    const world = await editTurn({ edits });

    expect(world.state.ports.leadEditCalls).toEqual([]);
    expect(world.state.ports.leadEditNotes).toEqual([]);
    const refusals = await refusalsOf(world);
    expect(refusals).toHaveLength(1);
    expect(refusals[0]).toMatchObject({ action: 'edit', code: 'edit_too_big' });
    expect(refusals[0]?.text).toContain('light implementer');
  });

  it('accepts 30 changed lines and refuses the 31st', async () => {
    const atBound = await editTurn({ edits: [{ file: 'a.md', old: fileLines(30), new: 'x' }] });
    const past = await editTurn({ edits: [{ file: 'a.md', old: fileLines(31), new: 'x' }] });

    expect(atBound.state.ports.leadEditCalls).toHaveLength(1);
    expect(past.state.ports.leadEditCalls).toEqual([]);
    expect((await refusalsOf(past))[0]).toMatchObject({ code: 'edit_too_big' });
  });

  it.each(['package.json', 'pnpm-lock.yaml', '.github/workflows/ci.yml', '.husky/pre-commit'])(
    'refuses %s, a dependency or protected file',
    async (file) => {
      const world = await editTurn({ edits: [{ ...FIX, file }] });

      expect(world.state.ports.leadEditCalls).toEqual([]);
      expect((await refusalsOf(world))[0]).toMatchObject({ action: 'edit', code: 'edit_refused' });
    },
  );

  it('refuses when no mount fits, naming the folders it could use', async () => {
    const world = await editTurn({ edits: [FIX], mount: null });

    expect(world.state.ports.leadEditCalls).toEqual([]);
    const refusal = (await refusalsOf(world))[0];
    expect(refusal).toMatchObject({ action: 'edit', code: 'mount_ambiguous' });
    expect(refusal?.text).toContain('notify-relay');
  });

  it('refuses when old text no longer matches and writes no card', async () => {
    const world = await editTurn({
      edits: [FIX],
      outcome: {
        kind: 'refused',
        message: 'the text to replace is not in README.md as written: read the file again',
      },
    });

    expect(world.state.ports.leadEditNotes).toEqual([]);
    const refusal = (await refusalsOf(world))[0];
    expect(refusal).toMatchObject({ action: 'edit', code: 'edit_refused' });
    expect(refusal?.text).toContain('read the file again');
    expect(refusal?.text).toContain('Nothing was changed');
  });

  it('refuses while a writer agent holds the folder and says why', async () => {
    const world = await editTurn({ edits: [FIX], outcome: { kind: 'locked' } });

    expect(world.state.ports.leadEditNotes).toEqual([]);
    const refusal = (await refusalsOf(world))[0];
    expect(refusal).toMatchObject({ action: 'edit', code: 'edit_refused' });
    expect(refusal?.text).toContain('An agent is changing files in that folder');
  });

  it('refuses with the reason when git failed, and writes no card', async () => {
    const world = await editTurn({
      edits: [FIX],
      outcome: { kind: 'failed', message: 'git failed: index.lock exists' },
    });

    expect(world.state.ports.leadEditNotes).toEqual([]);
    expect((await refusalsOf(world))[0]?.text).toContain('index.lock exists');
  });

  it('wakes the Lead with the refusal and counts the turn as no progress', async () => {
    const world = await editTurn({ edits: [FIX], outcome: { kind: 'locked' } });

    const tree = await getAutoTree({ db: world.state.world.db, treeId: world.treeId });
    expect(tree).toMatchObject({ noProgressStreak: 1 });
    expect(world.state.ports.autoTurns).toHaveLength(2);
  });

  it.each([
    ['pending', 'check_pending'],
    ['held', 'held'],
  ] as const)('refuses like any writer while the first check is %s', async (check, code) => {
    const world = await makeRuntimeWorld({ capUsd: 10 });
    await setGuideCheck(world, check);
    await userSays({ world, id: 'outbox-user-1', text: 'fix the receive typo in the README' });

    await autoTurnEndsWithBlock({ world, block: editBlock([FIX]) });

    expect(world.state.ports.leadEditCalls).toEqual([]);
    expect((await refusalsOf(world))[0]).toMatchObject({ action: 'edit', code });
  });

  it('names the edit by its run, so a turn settled again meets the same key', async () => {
    const world = await editTurn({ edits: [FIX] });

    expect(world.state.ports.leadEditCalls[0]?.holder).toMatch(/^lead-edit:\S+$/);
  });
});
