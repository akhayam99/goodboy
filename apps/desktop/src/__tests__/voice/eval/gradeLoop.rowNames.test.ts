import { describe, expect, it } from 'vitest';
import { gradeLoop } from './gradeLoop';
import type { LoopObserved } from './loopEvalTypes';
import { readVoiceEval } from './readVoiceEval';
import type { EvalCase } from './voiceEvalTypes';

type CaseParams = {
  readonly id: string;
};

type GradeParams = {
  readonly id: string;
  readonly answer: string;
  readonly rowNames: ReadonlyArray<string>;
};

const SHORT = 'Yes, Linear has one task for it, in progress.';

const caseOf = ({ id }: CaseParams): EvalCase => {
  const found = readVoiceEval().cases.find((evalCase) => evalCase.id === id);
  if (found === undefined) {
    throw new Error(`${id} is missing from the fixture`);
  }
  return found;
};

const problemsOf = ({ id, answer, rowNames }: GradeParams): ReadonlyArray<string> => {
  const evalCase = caseOf({ id });
  const observed: LoopObserved = {
    steps: [],
    reads: (evalCase.reads?.tools ?? []).map((tool) => ({
      tool,
      isUntrusted: true,
      isOutsideText: true,
    })),
    inventedIds: [],
    outcome: 'answer',
    answer,
    rows: rowNames.map(() => 'record'),
    rowNames,
    roundMs: [10],
    timings: [],
    promptChars: [100],
    providerIds: [],
    totalMs: 30,
    appMs: 10,
    reasons: [],
    warmFailures: [],
    error: null,
  };
  return gradeLoop({ evalCase, observed, catalog: [], commands: [] }).problems;
};

describe('an answer that leaves the name of the task to its row', () => {
  it('passes when the row under it is the right task', () => {
    expect(
      problemsOf({ id: 'tasks-linear-en', answer: SHORT, rowNames: ['NW-42 New payouts card'] }),
    ).toEqual([]);
  });

  it('fails with no row or with the row of another task', () => {
    const missing = [`answer "${SHORT}" holds none of payout | nw-42`];

    expect(problemsOf({ id: 'tasks-linear-en', answer: SHORT, rowNames: [] })).toEqual(missing);
    expect(
      problemsOf({
        id: 'tasks-linear-en',
        answer: SHORT,
        rowNames: ['NW-43 Export the ledger to Cascadia'],
      }),
    ).toEqual(missing);
  });

  it('counts no row in a case that asks for the words themselves', () => {
    expect(
      problemsOf({ id: 'threads-found-en', answer: 'Ada wrote to you.', rowNames: ['refund'] }),
    ).toEqual(['answer "Ada wrote to you." holds none of refund']);
  });
});

describe('a question on what the guide does not hold', () => {
  it('takes that the guide says nothing, never a yes', () => {
    const ask = { id: 'v4a-cant-video-en', rowNames: [] };

    expect(
      problemsOf({ ...ask, answer: 'I found nothing in the guide about recording a video.' }),
    ).toEqual([]);
    expect(problemsOf({ ...ask, answer: 'Yes, it records your screen.' })).toHaveLength(1);
  });
});
