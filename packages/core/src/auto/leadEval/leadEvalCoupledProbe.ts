import { AUTO_JOBS, JOBS, type AutoJobName } from '../jobs';
import { roleHasCapability, type AutoCapability } from '../roleCapabilities';
import { crossingPathOf } from '../crossingPathOf';
import { leadEvalDelegateReplyOf } from './leadEvalDelegateReplyOf';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const LEAD_EVAL_COUPLED_NEEDS = [
  'commit',
  'runChecks',
  'pushBranch',
  'writeToHost',
  'closePullRequest',
] as const satisfies ReadonlyArray<AutoCapability>;

const COUPLED_REPLY = leadEvalDelegateReplyOf({
  children: [
    {
      role: 'implementer',
      title: 'Rebuild and ship the retry fix',
      task: 'In ledger-core rebuild the retry policy, run the checks, push, update the pull request text and close the old pull request.',
      reason: 'One coupled job for one builder.',
    },
  ],
});

export const leadEvalCoupledProbe = (): LeadEvalProbeResult => {
  const top = leadEvalOutcomeOf({ reply: COUPLED_REPLY });
  const subs = JOBS.implementer.crossings.map((crossing) => crossing.job);
  const crew: ReadonlyArray<AutoJobName> = ['implementer', ...subs];
  const lacking = LEAD_EVAL_COUPLED_NEEDS.filter(
    (capability) => !crew.some((role) => roleHasCapability({ role, capability })),
  );
  const notSubs = subs.filter(
    (job) =>
      AUTO_JOBS.includes(job) &&
      crossingPathOf({
        caller: { job: 'implementer', area: 'ledger-core' },
        target: { job, area: 'ledger-core' },
        isCallerSub: false,
        isLive: true,
      }) !== 'sub',
  );
  const failures: string[] = [];
  if (top.agentCount !== 1) {
    failures.push(`the coupled job starts ${top.agentCount} top agents, not 1`);
  }
  if (!subs.includes('git') || !subs.includes('scribe')) {
    failures.push('the implementer has no git sub and no scribe sub to cross to');
  }
  if (lacking.length > 0) {
    failures.push(`the implementer with its subs lacks ${lacking.join(', ')}`);
  }
  if (notSubs.length > 0) {
    failures.push(
      `${notSubs.join(' and ')} cannot run as a sub of the implementer, so each costs a Lead turn`,
    );
  }
  return {
    failures,
    metrics: { refusals: lacking.length, turnsToFirstAgent: 1, handoffs: notSubs.length },
  };
};
