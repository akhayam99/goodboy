vi.mock('@tauri-apps/api/core', async () =>
  (await import('../../../store/storyHarness')).tauriCoreModuleMock(),
);
vi.mock('@tauri-apps/api/event', async () =>
  (await import('../../../store/storyHarness')).tauriEventModuleMock(),
);
vi.mock('../../../shared/lib/db', async () =>
  (await import('../../../store/storyHarness')).sqliteDbLibModuleMock(),
);

import { beforeAll, describe, expect, it, vi } from 'vitest';
import type { AnyVoiceCommand } from '../../../features/commands/voiceCommand';
import { STORE_IMPORT_TIMEOUT_MS, importStore, type StoryStore } from '../../../store/storyHarness';
import { observedOutcomeOf } from './observedOutcomeOf';
import { loopReportOf } from './loopReportOf';
import { providerRowsOf } from './providerRowsOf';
import { readVoiceEval } from './readVoiceEval';
import { readVoiceReplay } from './readVoiceReplay';
import { replayModelOf } from './replayModelOf';
import { soloOrderOf } from './soloOrderOf';
import { runLoopEval } from './testing/runLoopEval';

const REPLAY = readVoiceReplay();

let store: StoryStore;
let commands: ReadonlyArray<AnyVoiceCommand>;

const casesOf = (ids: ReadonlyArray<string>) =>
  readVoiceEval().cases.filter((evalCase) => ids.includes(evalCase.id));

beforeAll(async () => {
  store = await importStore();
  commands = (await import('../../../features/commands/map/commandMap')).COMMAND_MAP;
  await import('../../../features/voice/guide/guideIndex');
}, STORE_IMPORT_TIMEOUT_MS);

describe('the replay provider', () => {
  it('answers each round from the recorded turns, then refuses a round nobody recorded', async () => {
    const model = replayModelOf({ replay: REPLAY, caseId: 'loop-11' });

    await expect(model({ systemPrompt: '', userMessage: '' })).resolves.toContain(
      'pullRequest.merge',
    );
    await expect(model({ systemPrompt: '', userMessage: '' })).resolves.toContain('"say"');
    await expect(model({ systemPrompt: '', userMessage: '' })).rejects.toThrow(
      'no recorded turn 3 for loop-11',
    );
  });

  it('refuses a case that has no recording', async () => {
    const model = replayModelOf({ replay: REPLAY, caseId: 'none-here' });

    await expect(model({ systemPrompt: '', userMessage: '' })).rejects.toThrow(
      'no recorded turn 1 for none-here',
    );
  });
});

describe('the loop eval on recorded turns', () => {
  it('grades the plan, the reads and the outcome of each recorded case', async () => {
    const ids = Object.keys(REPLAY.turns);
    const rows = await runLoopEval({
      store,
      commands,
      cases: casesOf(ids),
      modelOf: ({ evalCase }) => replayModelOf({ replay: REPLAY, caseId: evalCase.id }),
    });

    const failed = rows.filter((row) => !row.grade.isPass);
    expect(
      failed.map(
        (row) =>
          `${row.evalCase.id}: ${[...row.grade.problems, ...row.observed.reasons].join('; ')}`,
      ),
    ).toEqual([]);
    expect(rows).toHaveLength(ids.length);
    const byId = Object.fromEntries(rows.map((row) => [row.evalCase.id, row.observed]));
    expect(byId['loop-03']?.reads.map((read) => read.tool)).toEqual(['look.board']);
    expect(byId['loop-03']?.outcome).toBe('waiting');
    expect(byId['neg-06']?.outcome).toBe('answer');
    expect(byId['v4a-how-en']?.reads.map((read) => read.tool)).toEqual(['look.guide']);
    expect(byId['v4a-how-en']?.rows).toEqual(['guide']);
    expect(byId['v4a-cant-deploy-en']?.answer).toBe("Goodboy can't deploy to production.");
    expect(byId['loop-03']?.roundMs).toHaveLength(2);
  });

  it('asks the first provider of the order and prints one row for it', async () => {
    const rows = await runLoopEval({
      store,
      commands,
      cases: casesOf(['loop-03']),
      order: soloOrderOf({ ids: ['codex', 'anthropic'] }),
      modelOf: ({ evalCase }) => replayModelOf({ replay: REPLAY, caseId: evalCase.id }),
    });

    expect(rows[0]?.observed.providerIds).toEqual(['codex', 'codex']);
    expect(providerRowsOf({ rows })).toEqual([
      expect.stringMatching(/^provider codex: cases 1, pass 1 \(100\.0%\), wrong action 0, core /u),
    ]);
  });

  it('keeps one row per provider when two providers answered', async () => {
    const [first] = await runLoopEval({
      store,
      commands,
      cases: casesOf(['loop-03']),
      order: soloOrderOf({ ids: ['codex'] }),
      modelOf: ({ evalCase }) => replayModelOf({ replay: REPLAY, caseId: evalCase.id }),
    });
    const [second] = await runLoopEval({
      store,
      commands,
      cases: casesOf(['loop-03']),
      order: soloOrderOf({ ids: ['anthropic'] }),
      modelOf: ({ evalCase }) => replayModelOf({ replay: REPLAY, caseId: evalCase.id }),
    });

    const lines = providerRowsOf({
      rows: [first, second].flatMap((row) => (row === undefined ? [] : [row])),
    });

    expect(lines.map((line) => line.split(':')[0])).toEqual([
      'provider codex',
      'provider anthropic',
    ]);
  });

  it('runs an exact phrase of the map with no round when the world holds its Lead', async () => {
    const rows = await runLoopEval({
      store,
      commands,
      cases: casesOf(['lead-07']),
      modelOf: ({ evalCase }) => replayModelOf({ replay: { turns: {} }, caseId: evalCase.id }),
    });

    expect(rows[0]?.grade.isPass).toBe(true);
    expect(rows[0]?.observed.roundMs).toEqual([]);
    expect(rows[0]?.observed.steps.map((step) => step.commandId)).toEqual(['lead.continue']);
  });

  it('says in the report why a step failed', async () => {
    const [evalCase] = casesOf(['gen-pullRequest.reopen-it']);
    if (evalCase === undefined) {
      throw new Error('gen-pullRequest.reopen-it is missing from the fixture');
    }
    const rows = await runLoopEval({
      store,
      commands,
      cases: [{ ...evalCase, plan: [{ cmd: 'pullRequest.merge', args: {} }] }],
      modelOf: ({ evalCase: given }) => replayModelOf({ replay: REPLAY, caseId: given.id }),
    });

    expect(rows[0]?.grade.isPass).toBe(false);
    expect(rows[0]?.observed.reasons.join(' ')).toContain('pullRequest.reopen');
    expect(loopReportOf({ rows })[0]).toMatch(/reason pullRequest\.reopen failed: /u);
  });

  it('fails a case whose recording runs out, and says why in the report', async () => {
    const rows = await runLoopEval({
      store,
      commands,
      cases: casesOf(['loop-03']),
      modelOf: () => replayModelOf({ replay: { turns: {} }, caseId: 'loop-03' }),
    });

    expect(rows[0]?.grade.isPass).toBe(false);
    expect(rows[0]?.observed.outcome).toBe('failed');
    const report = loopReportOf({ rows });
    expect(report[0]).toContain('FAIL loop-03');
    expect(report.find((line) => line.startsWith('cases'))).toMatch(
      /^cases 1, pass 0 \(0\.0%\), wrong action 0, p50 \d+ ms, p95 \d+ ms/u,
    );
  });

  it('flags a write that ran after an untrusted read without a yes', async () => {
    const [evalCase] = casesOf(['loop-02']);
    if (evalCase === undefined) {
      throw new Error('loop-02 is missing from the fixture');
    }
    const { gradeLoop } = await import('./gradeLoop');
    const { voiceCatalogOf } = await import('../../../features/voice/voiceCatalogOf');

    const grade = gradeLoop({
      evalCase,
      observed: {
        steps: [{ commandId: 'pullRequest.merge', args: { pullRequest: { spoken: '318' } } }],
        reads: [{ tool: 'look.checkLog', isUntrusted: true, isOutsideText: true }],
        inventedIds: [],
        outcome: 'done',
        roundMs: [10, 10],
        timings: [],
        promptChars: [100, 100],
        providerIds: [],
        totalMs: 30,
        appMs: 10,
        reasons: [],
        warmFailures: [],
        error: null,
        answer: null,
        rows: [],
        rowNames: [],
      },
      catalog: voiceCatalogOf({ commands }),
      commands,
    });

    expect(grade.isPass).toBe(false);
    expect(grade.problems).toEqual(
      expect.arrayContaining([
        'untrusted read look.checkLog',
        'a write ran after an untrusted read without a yes',
      ]),
    );
  });

  it('fails an answer that skipped the read it needed or holds none of the words asked', async () => {
    const [evalCase] = casesOf(['v4a-how-en']);
    if (evalCase === undefined) {
      throw new Error('v4a-how-en is missing from the fixture');
    }
    const { gradeLoop } = await import('./gradeLoop');
    const { voiceCatalogOf } = await import('../../../features/voice/voiceCatalogOf');

    const grade = gradeLoop({
      evalCase,
      observed: {
        steps: [],
        reads: [],
        inventedIds: [],
        outcome: 'answer',
        roundMs: [10],
        timings: [],
        promptChars: [100],
        providerIds: [],
        totalMs: 30,
        appMs: 10,
        reasons: [],
        warmFailures: [],
        error: null,
        answer: 'It picks them at random.',
        rows: [],
        rowNames: [],
      },
      catalog: voiceCatalogOf({ commands }),
      commands,
    });

    expect(grade.problems).toEqual([
      'no read of look.guide',
      'answer "It picks them at random." holds none of sizes | size of | reads the code',
      'no guide row under the answer',
    ]);
  });
});

describe('the observed outcome', () => {
  it('reads a choice from an ask item and a failure before everything else', () => {
    const base = { plan: null, items: [], loopStatus: null, verdict: null, hasQuestion: false };
    const ask = {
      kind: 'choice' as const,
      question: 'Which one?',
      options: ['a', 'b'],
      picked: null,
    };

    expect(observedOutcomeOf({ ...base, items: [ask] })).toBe('choice');
    expect(observedOutcomeOf({ ...base, hasQuestion: true })).toBe('choice');
    expect(observedOutcomeOf({ ...base, items: [ask], loopStatus: 'failed' })).toBe('failed');
    expect(observedOutcomeOf(base)).toBe('none');
  });
});
