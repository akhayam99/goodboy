import type { DelegationResultV1 } from '@goodboy/core/auto';
import { isOverQuestionLimit } from './isOverQuestionLimit';
import type { ReviseParams } from './reviseParams';

export type PlainOutcomeParams = {
  readonly params: ReviseParams;
  readonly envelope: DelegationResultV1;
};

export type PlainOutcome = Readonly<{
  outcome: DelegationResultV1['outcome'];
  reason: string | null;
}>;

export const plainOutcomeOf = ({ params, envelope }: PlainOutcomeParams): PlainOutcome => {
  const { ended, delegation, closing, attribution } = params;
  if (ended.exit === 'error' && ended.failure !== undefined) {
    return { outcome: 'failed', reason: ended.failure };
  }
  if (attribution.refusal !== null && ended.exit === 'ok') {
    return { outcome: 'failed', reason: attribution.refusal };
  }
  if (attribution.hasReadOnlyViolation && ended.exit === 'ok') {
    return { outcome: 'failed', reason: 'role_read_only_violation' };
  }
  if (closing.question !== null && ended.exit === 'ok' && isOverQuestionLimit({ delegation })) {
    return { outcome: 'blocked', reason: 'question_limit' };
  }
  return { outcome: envelope.outcome, reason: envelope.reason };
};
