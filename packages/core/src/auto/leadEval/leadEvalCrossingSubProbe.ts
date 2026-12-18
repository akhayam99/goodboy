import { crossingAnswerOf } from '../crossingAnswerOf';
import { crossingPathOf } from '../crossingPathOf';
import { JOBS } from '../jobs';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const REPORT = 'Rounded the refund total in payments-api/src/refund.ts. Tests pass.';

export const leadEvalCrossingSubProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  if (!JOBS.tester.crossings.some((crossing) => crossing.job === 'implementer')) {
    failures.push('the tester row names no implementer to cross to for a production fix');
  }
  const path = crossingPathOf({
    caller: { job: 'tester', area: 'payments-api' },
    target: { job: 'implementer', area: 'payments-api' },
    isCallerSub: false,
    isLive: true,
  });
  if (path !== 'sub') {
    failures.push(`the tester's request for an implementer runs as ${path}, not as a sub`);
  }
  const answer = crossingAnswerOf({
    path,
    job: 'implementer',
    report: REPORT,
    handoverId: null,
  });
  if (answer !== REPORT) {
    failures.push('the sub report does not come back on stdout as written');
  }
  return { failures, metrics: { refusals: 0, turnsToFirstAgent: null } };
};
