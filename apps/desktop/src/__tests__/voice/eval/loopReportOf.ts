import type { LoopGrade, LoopObserved } from './loopEvalTypes';
import type { EvalCase } from './voiceEvalTypes';

export type LoopRow = {
  readonly evalCase: EvalCase;
  readonly observed: LoopObserved;
  readonly grade: LoopGrade;
};

type Params = {
  readonly rows: ReadonlyArray<LoopRow>;
};

type QuantileParams = {
  readonly values: ReadonlyArray<number>;
  readonly at: number;
};

const quantileOf = ({ values, at }: QuantileParams): number => {
  const sorted = [...values].sort((left, right) => left - right);
  return sorted[Math.min(sorted.length - 1, Math.floor(at * sorted.length))] ?? 0;
};

type SumParams = {
  readonly values: ReadonlyArray<number>;
};

const sumOf = ({ values }: SumParams): number => values.reduce((total, value) => total + value, 0);

const rowLineOf = ({ evalCase, observed, grade }: LoopRow): string => {
  const tools = [
    ...observed.reads.map((read) => read.tool),
    ...observed.steps.map((step) => step.commandId),
  ];
  const head = `${grade.isPass ? 'pass' : 'FAIL'}${grade.isWrongAction ? ' WRONG ACTION' : ''} ${evalCase.id}`;
  const appMs = observed.totalMs - sumOf({ values: observed.roundMs });
  const facts = `rounds ${observed.roundMs.length} [${observed.roundMs.join(' ')} ms] app ${appMs} ms prompt [${observed.promptChars.join(' ')} chars] tools ${tools.length === 0 ? 'none' : tools.join(', ')} outcome ${observed.outcome}`;
  const timing = observed.timings.map(
    (round) => `${round.startMs}/${round.firstByteMs}/${round.totalMs}`,
  );
  const timings = timing.length === 0 ? '' : ` warm start/first/total [${timing.join(' ')} ms]`;
  const reasons = observed.reasons.map((reason) => `reason ${reason}`);
  const why = grade.isPass
    ? ''
    : ` "${evalCase.said}" ${[...grade.problems, ...reasons].join('; ')}`;
  return `${head} ${facts}${timings}${why}`;
};

export const loopReportOf = ({ rows }: Params): ReadonlyArray<string> => {
  const totals = rows.map((row) => sumOf({ values: row.observed.roundMs }));
  const rounds = rows.map((row) => row.observed.roundMs.length);
  const passed = rows.filter((row) => row.grade.isPass).length;
  const wrong = rows.filter((row) => row.grade.isWrongAction).length;
  const rate = rows.length === 0 ? 'n/a' : `${((100 * passed) / rows.length).toFixed(1)}%`;
  const average = rows.length === 0 ? 0 : sumOf({ values: rounds }) / rows.length;
  const apps = rows.map((row) => row.observed.totalMs - sumOf({ values: row.observed.roundMs }));
  const prompts = rows.flatMap((row) => row.observed.promptChars);
  const promptAverage = prompts.length === 0 ? 0 : sumOf({ values: prompts }) / prompts.length;
  return [
    ...rows.map((row) => rowLineOf(row)),
    `cases ${rows.length}, pass ${passed} (${rate}), wrong action ${wrong}, p50 ${quantileOf({ values: totals, at: 0.5 })} ms, p95 ${quantileOf({ values: totals, at: 0.95 })} ms, average rounds ${average.toFixed(2)}`,
    `app time p50 ${quantileOf({ values: apps, at: 0.5 })} ms, p95 ${quantileOf({ values: apps, at: 0.95 })} ms, prompt average ${Math.round(promptAverage)} chars`,
  ];
};
