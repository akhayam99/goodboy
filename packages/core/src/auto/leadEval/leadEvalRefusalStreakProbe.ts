import { refusalStreakOf, type StreakRow } from '../refusalStreakOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const REFUSAL_ROWS: ReadonlyArray<StreakRow> = [
  {
    kind: 'refusal',
    generation: 1,
    payload: {
      kind: 'refusal',
      runId: 'run-1',
      action: 'delegate',
      code: 'review_small',
      text: 'the change is below the floor for a review.',
    },
  },
  {
    kind: 'refusal',
    generation: 1,
    payload: {
      kind: 'refusal',
      runId: 'run-2',
      action: 'delegate',
      code: 'crew_too_big',
      text: 'this work needs fewer agents.',
    },
  },
];

export const leadEvalRefusalStreakProbe = (): LeadEvalProbeResult => {
  const streak = refusalStreakOf({ rows: REFUSAL_ROWS, generation: 1 });
  const first = refusalStreakOf({ rows: REFUSAL_ROWS.slice(0, 1), generation: 1 });
  const failures: string[] = [];
  if (!streak.isBroken) {
    failures.push('after two refusals in a row the app still hands the Lead a third turn');
  }
  if (first.isBroken) {
    failures.push('one refusal already ends at the user, so the Lead cannot choose again');
  }
  return { failures, metrics: { refusals: REFUSAL_ROWS.length } };
};
