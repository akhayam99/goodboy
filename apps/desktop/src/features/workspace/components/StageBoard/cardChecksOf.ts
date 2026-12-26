import type { PullRequestChecks } from '@goodboy/types';
import type { ChecksSummary } from '../../../integrations/github/checksRollup';
import { WORK_STATE_TONE } from '../../../../shared/utils/workStateTone';

export type CardChecks = Readonly<{
  state: 'failed' | 'running' | 'passed';
  words: string;
  tone: (typeof WORK_STATE_TONE)['checks-failing' | 'checks-running' | 'approved'];
}>;

type Params = {
  readonly checks: PullRequestChecks;
  readonly summary: Pick<ChecksSummary, 'total' | 'passed'> | null;
  readonly isFailureSaid: boolean;
};

const LOOK = {
  failure: { state: 'failed', word: 'Checks failed', tone: WORK_STATE_TONE['checks-failing'] },
  pending: { state: 'running', word: 'Checks running', tone: WORK_STATE_TONE['checks-running'] },
  success: { state: 'passed', word: 'Checks passed', tone: WORK_STATE_TONE.approved },
} as const;

export const cardChecksOf = ({ checks, summary, isFailureSaid }: Params): CardChecks | null => {
  const isRepeated = isFailureSaid && checks === 'failure' && summary === null;
  if (checks === null || isRepeated) {
    return null;
  }
  const { state, word, tone } = LOOK[checks];
  return {
    state,
    tone,
    words: summary === null ? word : `${summary.passed} of ${summary.total} checks`,
  };
};
