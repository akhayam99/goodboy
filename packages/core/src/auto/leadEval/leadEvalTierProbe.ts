import { rungForStep } from '../../providers/autoRouting/slotRungs';
import { AUTO_JOBS, JOBS } from '../jobs';
import { crossingPathOf } from '../crossingPathOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const RUNG_ORDER = ['quick', 'light', 'standard', 'hard', 'top'] as const;

export const leadEvalTierProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  for (const job of AUTO_JOBS) {
    const small = RUNG_ORDER.indexOf(rungForStep({ slot: job, size: 'small' }));
    const normal = RUNG_ORDER.indexOf(rungForStep({ slot: job, size: null }));
    const large = RUNG_ORDER.indexOf(rungForStep({ slot: job, size: 'large' }));
    if (small > normal || normal > large) {
      failures.push(`${job} does not rise with its size`);
    }
  }
  const scribe = RUNG_ORDER.indexOf(rungForStep({ slot: 'scribe', size: null }));
  const implementer = RUNG_ORDER.indexOf(rungForStep({ slot: 'implementer', size: null }));
  if (JOBS.scribe.tier !== 'light' || scribe >= implementer) {
    failures.push('the scribe does not run lighter than the implementer');
  }
  const scribeSub = crossingPathOf({
    caller: { job: 'implementer', area: 'ledger-core' },
    target: { job: 'scribe', area: 'ledger-core' },
    isCallerSub: false,
    isLive: true,
  });
  if (scribeSub !== 'sub') {
    failures.push('a scribe sub of an implementer cannot start, so it never runs on its own tier');
  }
  return { failures, metrics: {} };
};
