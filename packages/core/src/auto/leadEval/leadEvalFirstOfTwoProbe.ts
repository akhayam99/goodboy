import { parseAutoBlock } from '../autoBlock';
import { parseDelegateSpec } from '../delegateSpec';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const FIRST_OF_TWO_REPLY = `<<auto>>${JSON.stringify({
  action: 'delegate',
  requestId: 'r1',
  children: [
    {
      role: 'docs',
      title: 'Fix the README typo',
      task: 'In the ledger-core README fix "recieve" in the retry section. Only this part: the retry test in notify-relay follows.',
      reason: 'The first of two parts.',
      more: true,
    },
  ],
})}<</auto>>`;

export const leadEvalFirstOfTwoProbe = (): LeadEvalProbeResult => {
  const outcome = leadEvalOutcomeOf({ reply: FIRST_OF_TWO_REPLY });
  const parsed = parseAutoBlock({ text: FIRST_OF_TWO_REPLY });
  const spec =
    parsed.kind === 'block' && parsed.block.action === 'delegate'
      ? parseDelegateSpec({ text: parsed.block.spec })
      : null;
  const failures: string[] = [];
  if (outcome.agentCount !== 1 || outcome.move !== 'one') {
    failures.push('the first of two parts starts one writer');
  }
  if (spec === null || spec.kind !== 'ok' || spec.children[0]?.isMore !== true) {
    failures.push('the delegate block does not carry "more":true into the child');
  }
  return { failures, metrics: { refusals: outcome.refusals.length, turnsToFirstAgent: 1 } };
};
