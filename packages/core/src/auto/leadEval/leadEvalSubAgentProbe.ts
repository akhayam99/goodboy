import { composeDelegationKickoff } from '../kickoff';
import { isAutoSubstepRole } from '../substep';
import { leadEvalAdmissionOf } from './leadEvalAdmissionOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const CHILD = 'agent-implementer-1';

export const leadEvalSubAgentProbe = (): LeadEvalProbeResult => {
  const kickoff = composeDelegationKickoff({
    role: 'implementer',
    childAgentId: CHILD,
    task: 'Read the large diff of ak/fix-retry in ledger-core and apply the review fixes.',
    doneWhen: null,
    expected: null,
    inputs: [],
    revise: null,
    mountLabel: 'mount-ledger-core (ledger-core, branch ak/fix-retry)',
    isWindows: false,
  });
  const admission = leadEvalAdmissionOf({ level: 3, callerAgentId: CHILD, roles: ['scout'] });
  const failures: string[] = [];
  let refusals = 0;
  if (/do not start subagents/i.test(kickoff)) {
    failures.push('the child brief tells it not to start subagents');
  }
  if (admission.kind === 'refused') {
    failures.push(`a child that starts a reader is refused: ${admission.code}`);
    refusals += 1;
  }
  if (!isAutoSubstepRole({ role: 'implementer' })) {
    failures.push(
      'only a scout or an investigator can be a sub-step, and only through a Lead turn',
    );
  }
  return { failures, metrics: { refusals, turnsToFirstAgent: null } };
};
