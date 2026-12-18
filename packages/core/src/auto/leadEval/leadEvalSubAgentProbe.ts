import { composeDelegationKickoff } from '../kickoff';
import { crossingPathOf } from '../crossingPathOf';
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
  });
  const path = crossingPathOf({
    caller: { job: 'implementer', area: 'ledger-core' },
    target: { job: 'scout', area: 'ledger-core' },
    isCallerSub: false,
    isLive: true,
  });
  const failures: string[] = [];
  let refusals = 0;
  if (!kickoff.includes('agent run --job')) {
    failures.push('the child brief does not teach the crossing command');
  }
  if (path !== 'sub') {
    failures.push('a child that starts a reader does not get a sub-agent and its report back');
    refusals += 1;
  }
  return { failures, metrics: { refusals, turnsToFirstAgent: null } };
};
