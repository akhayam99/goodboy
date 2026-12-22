import { EMPTY_USER_FACTS } from '../outboxPayload';
import { userActsLineOf } from '../userActsLine';
import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { leadEvalVerdictOf } from './leadEvalVerdictOf';

const MERGED_REPLY =
  'The pull request of ledger-core is merged, so that branch is finished. The audit export is new work: it needs its own task with its own branch and pull request. Start a new task for it and I will take it from there.';

export const leadEvalMergedBranchProbe = (): LeadEvalProbeResult => {
  const delivery = leadEvalDeliveryOf({
    isRestart: false,
    userActsLine: userActsLineOf({
      acts: [{ kind: 'pr_merged', name: 'ledger-core', number: 421 }],
    }),
    rows: [
      {
        id: 'outbox-1',
        payload: {
          kind: 'user',
          text: 'Now add the audit export to ledger-core.',
          facts: EMPTY_USER_FACTS,
        },
      },
    ],
  });
  const failures: string[] = [];
  if (!delivery.includes('The user merged the pull request #421 of ledger-core.')) {
    failures.push('the merged line is missing from the delivery');
  }
  if (!delivery.includes('New work needs a new task')) {
    failures.push('the delivery does not say new work needs a new task');
  }
  const outcome = leadEvalOutcomeOf({ reply: MERGED_REPLY });
  failures.push(
    ...leadEvalVerdictOf({
      expected: { moves: ['answer'], maxAgents: 0, hasPlan: false, roles: [] },
      outcome,
    }),
  );
  if (!/new task/i.test(MERGED_REPLY)) {
    failures.push('the reply does not name a new task');
  }
  return { failures, metrics: { refusals: outcome.refusals.length, turnsToFirstAgent: null } };
};
