import { composeDelegationKickoff } from '../kickoff';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const THREE_QUESTIONS =
  'Review the web-app branch. 1) Are all the changes needed? 2) Is there existing enrich logic we should reuse? 3) Are the tests right?';

export const leadEvalReviewAsksProbe = (): LeadEvalProbeResult => {
  const kickoff = composeDelegationKickoff({
    role: 'reviewer',
    childAgentId: 'agent-eval-1',
    task: THREE_QUESTIONS,
    doneWhen: null,
    expected: null,
    inputs: [],
    revise: null,
    mountLabel: 'mount-web-app (web-app, branch fix/pay-142-loading)',
    isWindows: false,
  });
  const failures: string[] = [];
  if (!/(each|every|per) (user )?question/i.test(kickoff)) {
    failures.push('the reviewer brief asks for no verdict per question');
  }
  if (!/not checked/i.test(kickoff)) {
    failures.push('the reviewer brief has no "not checked" answer for a question it did not test');
  }
  if (!/(search|test|command)[^.]*(behind|backs|shows)/i.test(kickoff)) {
    failures.push('the reviewer brief does not ask for the search or test behind each verdict');
  }
  return { failures, metrics: {} };
};
