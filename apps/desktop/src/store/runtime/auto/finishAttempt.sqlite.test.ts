import { describe, expect, it } from 'vitest';
import type { AutoLevel } from '@goodboy/core/auto';
import {
  getAutoArtifact,
  getAutoAttempt,
  insertArtifact,
  listAutoDelegations,
  listAutoOutbox,
} from '@goodboy/db';
import { AUTO_SEED_SESSION } from '@goodboy/db/test-helpers/auto-seeds';
import { brandId, type AgentId, type ArtifactId } from '@goodboy/types';
import {
  autoAnswers,
  autoDelegates,
  autoTurnEnds,
  childTurnEnds,
  makeRuntimeWorld,
  userSays,
  type RuntimeWorld,
} from './testing/runtimeWorld';
import { writeAutoLevel } from './level/writeAutoLevel';

const startWith = async (child: Readonly<Record<string, unknown>>): Promise<RuntimeWorld> => {
  const world = await makeRuntimeWorld();
  await userSays({ world, id: 'outbox-user-1', text: 'look at the ledger export' });
  await autoDelegates({ world, spec: { children: [child] } });
  await autoTurnEnds({ world });
  return world;
};

const SCOUT = { role: 'scout', task: 'find the export callers', reason: 'read only search' };
const IMPLEMENTER = {
  role: 'implementer',
  task: 'add the export',
  reason: 'a code change',
  mount: 'mount-ledger-core',
};

const SCRIBE = {
  role: 'scribe',
  task: 'write the pull request of the ledger export and open it as a draft',
  reason: 'pull request text is the work of a scribe',
  mount: 'mount-ledger-core',
};

const scribeClosing = (childAgentId: string) =>
  [
    '<<pr-title>>Add the ledger export<</pr-title>>',
    '<<pr-body>>Exports the ledger as CSV.<</pr-body>>',
    `<<step-done id="${childAgentId}">>`,
  ].join('\n');

const delegationOf = async (world: RuntimeWorld) => {
  const [delegation] = await listAutoDelegations({
    db: world.state.world.db,
    treeId: world.treeId,
  });
  if (delegation === undefined) {
    throw new Error('a delegation was expected');
  }
  return delegation;
};

const closing = (childAgentId: string, status = '') =>
  `Found three callers.\n<<step-done id="${childAgentId}"${status}>>`;

const captureReport = async (world: RuntimeWorld, runId: string) => {
  const delegation = await delegationOf(world);
  await world.state.world.db.execute(
    'INSERT INTO agents (id, session_id, ordinal, name, status) VALUES (?, ?, 9, ?, ?)',
    [delegation.childAgentId, AUTO_SEED_SESSION, 'scout', 'running'],
  );
  await insertArtifact({
    db: world.state.world.db,
    input: {
      id: brandId<ArtifactId>({ value: 'report-1' }),
      sessionId: AUTO_SEED_SESSION,
      agentId: brandId<AgentId>({ value: delegation.childAgentId }),
      kind: 'report',
      schemaVersion: 1,
      title: 'Callers of the export',
      sourceFormat: 'markdown',
      sourceText: '## Callers\n\n- ledger-core/export.ts',
      metadata: { reportType: 'session-summary' },
      sourceTurnId: runId,
    },
  });
};

describe('closing the work of one child', () => {
  it('registers the report the scout wrote and lists it in the result', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await captureReport(world, turn.runId);

    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });

    expect(
      await getAutoArtifact({
        db: world.state.world.db,
        artifactId: brandId<ArtifactId>({ value: 'report-1' }),
      }),
    ).toMatchObject({
      ownerAgentId: turn.childAgentId,
      ownerRole: 'scout',
      approvalState: 'needs_approval',
    });
    const text = world.state.ports.autoTurns[1]?.text ?? '';
    expect(text).toContain('artifact report-1 (report) "Callers of the export" version 1');
    expect(text).toContain('report-1 (report)');
    expect(world.errors).toEqual([]);
  });

  it('registers a report a writer attached and asks none of a writer that wrote none', async () => {
    const world = await startWith(IMPLEMENTER);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await captureReport(world, turn.runId);
    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });
    expect(
      await getAutoArtifact({
        db: world.state.world.db,
        artifactId: brandId<ArtifactId>({ value: 'report-1' }),
      }),
    ).toMatchObject({ ownerRole: 'implementer' });
    expect(world.state.ports.autoTurns[1]?.text).toContain('artifact report-1 (report)');
    expect((await delegationOf(world)).outcome).toBe('completed');

    const bare = await startWith(IMPLEMENTER);
    const bareTurn = bare.state.ports.childTurns[0];
    if (bareTurn === undefined) {
      throw new Error('a child was expected');
    }
    await childTurnEnds({ world: bare, index: 0, text: closing(bareTurn.childAgentId) });
    expect(bare.state.ports.autoTurns[1]?.text).not.toContain('could not be saved');
    expect((await delegationOf(bare)).outcome).toBe('completed');
  });

  it('hands Auto the head and the last line of a long answer with no outcome line', async () => {
    const world = await startWith(IMPLEMENTER);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    const body = Array.from({ length: 70 }, (_value, index) => `Part ${index} ${'z'.repeat(90)}`);
    const text = `${body.join('\n\n')}\nLast line: export verified.\n<<step-done id="${turn.childAgentId}">>`;
    await childTurnEnds({ world, index: 0, text });
    const told = world.state.ports.autoTurns[1]?.text ?? '';
    expect(told).toContain('Part 0 ');
    expect(told).toContain('no verdict');
    expect(told).toContain(' ... ');
    expect(told).not.toContain('Part 40 ');
    expect(told).toContain('Last line: export verified.');
    expect((await delegationOf(world)).outcome).toBe('completed');
  });

  it('records why a helper failed when its provider refused the model', async () => {
    const world = await startWith(IMPLEMENTER);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({
      world,
      index: 0,
      text: '',
      overrides: { exit: 'error', failure: 'model_not_available' },
    });

    expect(await delegationOf(world)).toMatchObject({
      outcome: 'failed',
      reason: 'model_not_available',
    });
    expect(world.state.ports.autoTurns[1]?.text).toContain('failed, model_not_available');
  });

  it('fails a scout that owes a report and wrote none', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });

    expect(world.state.ports.autoTurns[1]?.text).toContain('failed, report_missing');
    expect(world.state.ports.autoTurns[1]?.text).toContain('it wrote no report');
    expect((await delegationOf(world)).reason).toBe('report_missing');
    expect((await delegationOf(world)).outcome).toBe('failed');
  });

  it('says a scout released by Auto wrote no report, not that its report was not saved', async () => {
    const world = await startWith(SCOUT);
    const first = world.state.ports.childTurns[0];
    if (first === undefined) {
      throw new Error('a child was expected');
    }
    await childTurnEnds({
      world,
      index: 0,
      text: `Cannot read the pull request.\n<<ctx-question blocking="true">>Paste the threads?<</ctx-question>>\n<<artifact v=1 kind=report>>\n{"title":"Blocked","format":"markdown","content":"nothing read"}\n<</artifact>>`,
    });
    const delegation = await delegationOf(world);
    await autoAnswers({
      world,
      delegationId: delegation.id,
      questionId: `question-${first.attemptId}`,
      text: 'No longer needed. Stop here and report superseded.',
    });
    await autoTurnEnds({ world });

    await childTurnEnds({
      world,
      index: 1,
      text: `superseded, no further work here.\n<<step-done id="${first.childAgentId}">>`,
    });

    const settled = await delegationOf(world);
    expect(settled.outcome).toBe('failed');
    expect(settled.reason).toBe('report_missing');
    expect(world.state.ports.autoTurns.at(-1)?.text).toContain('failed, report_missing');
    expect(world.errors).toEqual([]);
  });

  it('keeps artifact_persistence_failed for a report block that was written but not stored', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({
      world,
      index: 0,
      text: `Two callers.\n<<artifact v=1 kind=report>>\n{"title":"Callers","format":"markdown","content":"exportLedger"}\n<</artifact>>\n<<step-done id="${turn.childAgentId}">>`,
    });

    expect((await delegationOf(world)).reason).toBe('artifact_persistence_failed');
  });

  it('reads a scout that returned with its report as done with a note, and keeps its request', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await captureReport(world, turn.runId);

    await childTurnEnds({
      world,
      index: 0,
      text: `${closing(turn.childAgentId, ' status="returned" needs="shell"')}\nNeeds a shell to list the commits of payments-api.`,
    });

    const delegation = await delegationOf(world);
    expect(delegation.outcome).toBe('completed');
    expect(delegation.reason).toBe('delivered_with_note');
    expect(delegation.result).toMatchObject({
      returned: {
        needs: { kind: 'shell' },
        request: 'Needs a shell to list the commits of payments-api.',
      },
      artifacts: [{ id: 'report-1', kind: 'report' }],
    });
    const told = world.state.ports.autoTurns[1]?.text ?? '';
    expect(told).toContain('artifact report-1 (report)');
    expect(told).toContain('it asks: Needs a shell to list the commits of payments-api.');
    expect(told).toContain('its own claim: the app saw no denied command');
    expect(told).not.toContain('send only the gap to a role that can');
    expect(told).not.toContain('permission set');
  });

  it('names a denied command only when the turn recorded one', async () => {
    const world = await startWith(IMPLEMENTER);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    world.state.ports.deniedCallsByRun[turn.runId] = ['Bash'];

    await childTurnEnds({
      world,
      index: 0,
      text: `${closing(turn.childAgentId, ' status="returned" needs="shell"')}\nPush the branch of payments-api.`,
    });

    const delegation = await delegationOf(world);
    expect(delegation.outcome).toBe('blocked');
    expect(delegation.reason).toBe('command_denied');
    const told = world.state.ports.autoTurns[1]?.text ?? '';
    expect(told).toContain('the app recorded 1 denied tool call for this agent (Bash)');
  });

  it('writes no app reason when a shell need came with no denied call', async () => {
    const world = await startWith(IMPLEMENTER);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({
      world,
      index: 0,
      text: `${closing(turn.childAgentId, ' status="returned" needs="shell"')}\nStart the database container of payments-api.`,
    });

    const delegation = await delegationOf(world);
    expect(delegation.reason).toBe('needs_shell');
    const told = world.state.ports.autoTurns[1]?.text ?? '';
    expect(told).toContain('its own claim: the app saw no denied command');
    expect(told).not.toContain('permission set');
    expect(told).not.toContain('denied tool call');
  });

  it('fails a scout that returned without a report as a lost report', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({
      world,
      index: 0,
      text: closing(turn.childAgentId, ' status="returned" needs="shell"'),
    });

    const delegation = await delegationOf(world);
    expect(delegation.outcome).toBe('failed');
    expect(delegation.reason).toBe('report_missing');
  });

  it('opens the pull request a Scribe wrote once and returns its link to Auto', async () => {
    const world = await startWith(SCRIBE);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({ world, index: 0, text: scribeClosing(turn.childAgentId) });

    expect(world.state.ports.publications).toHaveLength(1);
    expect(world.state.ports.publications[0]).toMatchObject({
      sessionId: AUTO_SEED_SESSION,
      mountId: 'mount-ledger-core',
      agentId: turn.childAgentId,
    });
    expect(world.state.ports.publications[0]?.output).toMatchObject({
      prTitle: 'Add the ledger export',
      prBody: 'Exports the ledger as CSV.',
    });
    expect((await delegationOf(world)).outcome).toBe('completed');
    expect(world.state.ports.autoTurns[1]?.text).toContain(
      'Pull request #421 is open: https://github.com/harborline/ledger-core/pull/421',
    );
  });

  it('fails the Scribe with the reason when the pull request could not be opened', async () => {
    const world = await startWith(SCRIBE);
    world.state.ports.setPublications([
      { kind: 'failed', message: 'GitHub refused the pull request: base branch is missing.' },
    ]);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({ world, index: 0, text: scribeClosing(turn.childAgentId) });

    const delegation = await delegationOf(world);
    expect(delegation.outcome).toBe('failed');
    expect(delegation.reason).toBe('GitHub refused the pull request: base branch is missing.');
    expect(world.state.ports.autoTurns[1]?.text).toContain('base branch is missing');
  });

  it('opens no pull request for a Scribe that stopped blocked, nor for other writers', async () => {
    const blocked = await startWith(SCRIBE);
    const scribeTurn = blocked.state.ports.childTurns[0];
    if (scribeTurn === undefined) {
      throw new Error('a child was expected');
    }
    await childTurnEnds({
      world: blocked,
      index: 0,
      text: closing(scribeTurn.childAgentId, ' status="blocked"'),
    });
    expect(blocked.state.ports.publications).toHaveLength(0);

    const implementer = await startWith(IMPLEMENTER);
    const turn = implementer.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await childTurnEnds({ world: implementer, index: 0, text: closing(turn.childAgentId) });
    expect(implementer.state.ports.publications).toHaveLength(0);
  });

  it('lists the files a writer changed, not the ones that were dirty before it', async () => {
    const world = await makeRuntimeWorld();
    await userSays({ world, id: 'outbox-user-1', text: 'add the export' });
    world.state.ports.setSnapshots('/work/harborline/ledger-core', [
      { head: 'abc123', entries: [{ path: 'src/dirty.ts', hash: 'h0' }], isPartial: false },
      {
        head: 'abc123',
        entries: [
          { path: 'src/dirty.ts', hash: 'h0' },
          { path: 'src/export.ts', hash: 'h1' },
        ],
        isPartial: false,
      },
    ]);
    await autoDelegates({ world, spec: { children: [IMPLEMENTER] } });
    await autoTurnEnds({ world });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });

    const text = world.state.ports.autoTurns[1]?.text ?? '';
    expect(text).toContain('changed files: src/export.ts (attempt), src/dirty.ts (preexisting)');
  });

  const endWithHeads = async ({
    committed,
    ending = 'def456',
    patch = '',
    level = 3,
  }: {
    readonly committed: ReadonlyArray<string> | Error;
    readonly ending?: string;
    readonly patch?: string;
    readonly level?: AutoLevel;
  }) => {
    const world = await makeRuntimeWorld();
    await writeAutoLevel({
      db: world.state.world.db,
      target: { sessionId: AUTO_SEED_SESSION },
      level,
    });
    await userSays({ world, id: 'outbox-user-1', text: 'add the export' });
    world.state.ports.setSnapshots('/work/harborline/ledger-core', [
      { head: 'abc123', entries: [], isPartial: false },
      { head: ending, entries: [], isPartial: false },
    ]);
    world.state.ports.setCommittedFiles('/work/harborline/ledger-core', committed);
    world.state.ports.setPatch('/work/harborline/ledger-core', patch);
    await autoDelegates({ world, spec: { children: [IMPLEMENTER] } });
    await autoTurnEnds({ world });
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });
    return world;
  };

  it('lists the files a writer committed even though the status is clean', async () => {
    const world = await endWithHeads({ committed: ['src/export.ts', 'src/export.test.ts'] });

    expect(world.state.ports.committedReads).toEqual([
      { worktreePath: '/work/harborline/ledger-core', base: 'abc123', head: 'def456' },
    ]);
    const text = world.state.ports.autoTurns[1]?.text ?? '';
    expect(text).toContain('changed files: src/export.test.ts (attempt), src/export.ts (attempt)');
  });

  it('stores how many lines a writer changed, counted from its committed diff', async () => {
    const world = await endWithHeads({
      committed: ['src/export.ts'],
      patch: [
        'diff --git a/src/export.ts b/src/export.ts',
        '--- a/src/export.ts',
        '+++ b/src/export.ts',
        '@@ -1,2 +1,3 @@',
        ' const EXPORT_CAP = 3;',
        '-const WINDOW = 100;',
        '+const WINDOW = 250;',
        '+const SKEW = 20;',
      ].join('\n'),
    });

    expect((await delegationOf(world)).result).toMatchObject({ verified: { changedLines: 3 } });
  });

  it('stores no line count for a read-only role', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await captureReport(world, turn.runId);

    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });

    const { result } = await delegationOf(world);
    expect(result).toHaveProperty('verified');
    expect(result).not.toHaveProperty('verified.changedLines');
  });

  it('lists no file for a rewrite that ended on the same tree', async () => {
    const world = await endWithHeads({ committed: [] });

    expect(world.state.ports.committedReads).toHaveLength(1);
    expect(world.state.ports.autoTurns[1]?.text ?? '').not.toContain('changed files');
    expect((await delegationOf(world)).outcome).toBe('completed');
  });

  it('does not diff when the head did not move', async () => {
    const world = await endWithHeads({ committed: ['src/never.ts'], ending: 'abc123' });

    expect(world.state.ports.committedReads).toEqual([]);
    expect(world.state.ports.autoTurns[1]?.text ?? '').not.toContain('changed files');
  });

  it('keeps the dirty files and settles when the tree diff cannot be read at level 4', async () => {
    const world = await endWithHeads({ committed: new Error('bad revision'), level: 4 });

    expect(world.state.ports.committedReads).toHaveLength(1);
    expect(world.state.ports.autoTurns[1]?.text ?? '').not.toContain('src/never.ts');
    expect((await delegationOf(world)).outcome).toBe('completed');
    expect(world.errors).toEqual([]);
  });

  it('fails the delegation when the tree diff cannot be read at level 3, where protected files ask', async () => {
    const world = await endWithHeads({ committed: new Error('bad revision') });

    expect(await delegationOf(world)).toMatchObject({
      outcome: 'failed',
      reason: 'the changed files could not be read, so its checks did not run and nothing landed',
    });
  });

  it('never diffs commits for a read-only role', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await captureReport(world, turn.runId);
    world.state.ports.setSnapshots('/work/harborline/ledger-core', [
      { head: 'def456', entries: [], isPartial: false },
    ]);

    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });

    expect(world.state.ports.committedReads).toEqual([]);
  });

  it('notes a change made by a read-only role, keeps its outcome and files a handover', async () => {
    const world = await startWith(SCOUT);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await captureReport(world, turn.runId);
    world.state.ports.setSnapshots('/work/harborline/ledger-core', [
      { head: 'abc123', entries: [{ path: 'src/sneaky.ts', hash: 'h9' }], isPartial: false },
    ]);

    await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });

    const text = world.state.ports.autoTurns[1]?.text ?? '';
    expect(text).toContain('src/sneaky.ts (unattributed)');
    expect(text).toContain('outside its job: src/sneaky.ts (code)');
    expect(text).not.toContain('role_read_only_violation');
    expect(world.state.ports.setAsides).toEqual([]);
    const delegation = await delegationOf(world);
    expect(delegation.outcome).toBe('completed');
    expect(delegation.result).toMatchObject({
      verified: { setAside: { isRestored: false, handover: { jobs: ['implementer'] } } },
    });
  });

  describe('a docs job that edits code', () => {
    const DOCS = {
      role: 'docs',
      task: 'document the export',
      reason: 'documentation only',
      mount: 'mount-ledger-core',
    };

    const endDocs = async ({ committed }: { readonly committed: ReadonlyArray<string> }) => {
      const world = await makeRuntimeWorld();
      await userSays({ world, id: 'outbox-user-1', text: 'document the export' });
      world.state.ports.setSnapshots('/work/harborline/ledger-core', [
        { head: 'abc123', entries: [], isPartial: false },
        { head: 'def456', entries: [], isPartial: false },
      ]);
      world.state.ports.setCommittedFiles('/work/harborline/ledger-core', committed);
      world.state.ports.setPatch(
        '/work/harborline/ledger-core',
        'diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-one\n+two',
      );
      await autoDelegates({ world, spec: { children: [DOCS] } });
      await autoTurnEnds({ world });
      const turn = world.state.ports.childTurns[0];
      if (turn === undefined) {
        throw new Error('a child was expected');
      }
      await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });
      return world;
    };

    it('completes, puts the code back, keeps the patch and files a handover', async () => {
      const world = await endDocs({ committed: ['docs/export.md', 'src/a.ts'] });

      expect(world.state.ports.setAsides).toEqual([
        {
          worktreePath: '/work/harborline/ledger-core',
          base: 'abc123',
          paths: ['src/a.ts'],
          message: 'chore: set aside changes outside the job',
        },
      ]);
      const delegation = await delegationOf(world);
      expect(delegation.outcome).toBe('completed');
      expect(delegation.result).toMatchObject({
        verified: {
          changedFiles: [{ path: 'docs/export.md', ownership: 'attempt' }],
          setAside: {
            isRestored: true,
            paths: [{ path: 'src/a.ts', kind: 'code', owner: 'implementer' }],
            patch: expect.stringContaining('+two'),
            handover: { jobs: ['implementer'] },
          },
        },
      });
      const text = world.state.ports.autoTurns[1]?.text ?? '';
      expect(text).toContain('outside its job: src/a.ts (code)');
      expect(text).toContain('put them back and kept the patch');
    });

    it('leaves the tree alone and says so when the restore fails', async () => {
      const world = await makeRuntimeWorld();
      await userSays({ world, id: 'outbox-user-1', text: 'document the export' });
      world.state.ports.setSnapshots('/work/harborline/ledger-core', [
        { head: 'abc123', entries: [], isPartial: false },
        { head: 'def456', entries: [], isPartial: false },
      ]);
      world.state.ports.setCommittedFiles('/work/harborline/ledger-core', ['src/a.ts']);
      world.state.ports.setSetAsideOutcome({ kind: 'failed', message: 'index is locked' });
      await autoDelegates({ world, spec: { children: [DOCS] } });
      await autoTurnEnds({ world });
      const turn = world.state.ports.childTurns[0];
      if (turn === undefined) {
        throw new Error('a child was expected');
      }
      await childTurnEnds({ world, index: 0, text: closing(turn.childAgentId) });

      const delegation = await delegationOf(world);
      expect(delegation.outcome).toBe('completed');
      expect(delegation.result).toMatchObject({
        verified: {
          changedFiles: [{ path: 'src/a.ts', ownership: 'attempt' }],
          setAside: { isRestored: false, patch: null },
        },
      });
      expect(world.state.ports.autoTurns[1]?.text ?? '').toContain('index is locked');
    });

    it('does nothing when a docs job changes only documentation', async () => {
      const world = await endDocs({ committed: ['docs/export.md'] });

      expect(world.state.ports.setAsides).toEqual([]);
      expect((await delegationOf(world)).result).not.toHaveProperty('verified.setAside');
    });
  });

  it('pauses a child that asks a question and queues the question for Auto at once', async () => {
    const world = await startWith(IMPLEMENTER);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }

    await childTurnEnds({
      world,
      index: 0,
      text: 'I need a choice.\n<<ctx-question blocking="true">>Which export format?<</ctx-question>>',
    });

    const attempt = await getAutoAttempt({ db: world.state.world.db, attemptId: turn.attemptId });
    expect(attempt).toMatchObject({ state: 'paused', questionId: `question-${turn.attemptId}` });
    expect((await delegationOf(world)).state).toBe('paused');
    expect(world.state.ports.autoTurns).toHaveLength(2);
    const text = world.state.ports.autoTurns[1]?.text ?? '';
    expect(text).toContain('QUESTIONS FROM YOUR AGENTS');
    expect(text).toContain('Which export format?');
    expect(text).not.toContain('RESULTS FROM YOUR AGENTS');
    expect(
      (await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId })).map((row) => [
        row.kind,
        row.state,
      ]),
    ).toEqual([
      ['user', 'accepted'],
      ['question', 'accepted'],
    ]);
  });

  it('ends a child blocked on its fourth question instead of asking again', async () => {
    const world = await startWith(IMPLEMENTER);
    const turn = world.state.ports.childTurns[0];
    if (turn === undefined) {
      throw new Error('a child was expected');
    }
    await world.state.world.db.execute('UPDATE auto_delegations SET question_cycles = 3');

    await childTurnEnds({
      world,
      index: 0,
      text: 'Again.\n<<ctx-question blocking="true">>One more thing?<</ctx-question>>',
    });

    expect((await delegationOf(world)).outcome).toBe('blocked');
    expect(
      (await listAutoOutbox({ db: world.state.world.db, treeId: world.treeId })).map(
        (row) => row.kind,
      ),
    ).toEqual(['user', 'results']);
  });
});
