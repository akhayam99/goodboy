import type { LeadEvalStatus } from './leadEvalExpectedFailure';
import type { LeadEvalMetrics } from './leadEvalProbe';

export type LeadEvalMetricsEntry = Readonly<{
  id: string;
  status: LeadEvalStatus;
  metrics: Partial<LeadEvalMetrics>;
}>;

type MetricsLineParams = {
  readonly entries: ReadonlyArray<LeadEvalMetricsEntry>;
};

type NumbersParams = {
  readonly values: ReadonlyArray<number | null | undefined>;
};

const numbersOf = ({ values }: NumbersParams): ReadonlyArray<number> =>
  values.flatMap((value) => (value == null ? [] : [value]));

export const leadEvalMetricsLineOf = ({ entries }: MetricsLineParams): string => {
  const refusals = numbersOf({ values: entries.map((entry) => entry.metrics.refusals) });
  const turns = numbersOf({ values: entries.map((entry) => entry.metrics.turnsToFirstAgent) });
  const coupled = entries.find((entry) => entry.id === 'coupled-job');
  const reAsks = numbersOf({ values: entries.map((entry) => entry.metrics.reAsks) });
  const expected = entries.filter((entry) => entry.status === 'expected-fail').length;
  return [
    `lead eval matrix: ${entries.length} rows, ${expected} failing as expected`,
    `refusals outside the safety class ${refusals.reduce((sum, value) => sum + value, 0)}`,
    `turns to first started agent ${turns.length === 0 ? 'n/a' : Math.max(...turns)}`,
    `handoffs on the coupled job ${coupled?.metrics.handoffs ?? 'n/a'}`,
    `re-asks of a decided fact ${reAsks.reduce((sum, value) => sum + value, 0)}`,
  ].join(', ');
};
