import { parseChildClosing } from '../closing';
import { JOBS } from '../jobs';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { leadEvalResultTextOf } from './leadEvalResultTextOf';

const SCRIBE_ASKS =
  'The pull request text needs a code change first.\n<<step-done id="agent-eval-1" status="returned" needs="role:implementer">>\nAn implementer in payments-api must round the refund total.';

const HANDOVER_REPLY = '<<auto>>{"action":"delegate","requestId":"r1","handover":"h3"}<</auto>>';

export const leadEvalCrossingHandoverProbe = (): LeadEvalProbeResult => {
  const closing = parseChildClosing({ text: SCRIBE_ASKS, childAgentId: 'agent-eval-1' });
  const result = leadEvalResultTextOf({
    role: 'scribe',
    childText: SCRIBE_ASKS,
    isArtifactExpected: false,
  });
  const started = leadEvalOutcomeOf({ reply: HANDOVER_REPLY });
  const failures: string[] = [];
  if (!JOBS.scribe.crossings.some((crossing) => crossing.job === 'implementer')) {
    failures.push('the scribe row names no implementer to hand over to');
  }
  if (closing.returned?.needs?.kind !== 'role') {
    failures.push('the scribe ask for an implementer does not read as a role request');
  }
  if (!/(h\d+|handover)/i.test(result.rendered)) {
    failures.push('the result line does not say who has the handover, so the child cannot go on');
  }
  if (started.agentCount !== 1 || started.isRefused) {
    failures.push('the Lead cannot start the handover with one field: it starts no agent');
  }
  return { failures, metrics: { turnsToFirstAgent: started.agentCount === 1 ? 1 : null } };
};
