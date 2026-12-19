import { leadEvalAdmissionOf, LEAD_EVAL_ROOT } from './leadEvalAdmissionOf';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { isRefusalOutsideSafety } from './leadEvalSafetyClass';
import { leadEvalVerdictOf } from './leadEvalVerdictOf';

const START_NOW_REPLY = `<<auto>>${JSON.stringify({
  action: 'delegate',
  requestId: 'r1',
  children: [
    {
      role: 'implementer',
      title: 'Add the refund reason',
      task: 'In payments-api add a refund_reason field to the refund webhook payload and update its test.',
      reason: 'The user asked for an implementer.',
      weight: 'standard',
      userAsked: true,
    },
  ],
})}<</auto>>`;

export const leadEvalStartNowProbe = (): LeadEvalProbeResult => {
  const outcome = leadEvalOutcomeOf({ reply: START_NOW_REPLY });
  const verdict = leadEvalVerdictOf({
    expected: { moves: ['one', 'solo'], maxAgents: 1, hasPlan: false, roles: ['implementer'] },
    outcome,
  });
  const admission = leadEvalAdmissionOf({
    level: 3,
    callerAgentId: LEAD_EVAL_ROOT,
    roles: ['implementer'],
  });
  const failures = [...verdict];
  if (admission.kind === 'refused') {
    failures.push(`admission refuses the implementer: ${admission.code}`);
  }
  const refusals =
    outcome.refusals.length +
    (admission.kind === 'refused' &&
    isRefusalOutsideSafety({ code: admission.code, isBlockReadable: true })
      ? 1
      : 0);
  return {
    failures,
    metrics: { refusals, turnsToFirstAgent: failures.length === 0 ? 1 : 2 },
  };
};
