import { JOBS } from '../jobs';
import { isAutoSubstepRole } from '../substep';
import { leadEvalAdmissionOf } from './leadEvalAdmissionOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const TESTER = 'agent-tester-1';

export const leadEvalCrossingSubProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  let refusals = 0;
  if (!JOBS.tester.crossings.some((crossing) => crossing.job === 'implementer')) {
    failures.push('the tester row names no implementer to cross to for a production fix');
  }
  if (!isAutoSubstepRole({ role: 'implementer' })) {
    failures.push(
      'a tester cannot start an implementer as a sub: the report would need a Lead turn',
    );
  }
  const admission = leadEvalAdmissionOf({
    level: 3,
    callerAgentId: TESTER,
    roles: ['implementer'],
  });
  if (admission.kind === 'refused') {
    failures.push(`the tester's request for an implementer is refused: ${admission.code}`);
    refusals += 1;
  }
  return { failures, metrics: { refusals, turnsToFirstAgent: null } };
};
