import { buildStateDigest } from '../digest';
import { EMPTY_USER_FACTS } from '../outboxPayload';
import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const NOW = 1_700_000_000_000;

const BACKFILL_TASK = 'Write the backfill script for refund totals in payments-api';

export const leadEvalNoDuplicateWorkProbe = (): LeadEvalProbeResult => {
  const digest = buildStateDigest({
    delegations: [
      {
        id: 'd2',
        role: 'implementer',
        state: 'settled',
        outcome: 'completed',
        task: BACKFILL_TASK,
        createdAt: NOW - 30 * 60_000,
        question: null,
      },
    ],
    nowMs: NOW,
  });
  const turn = leadEvalDeliveryOf({
    rows: [
      {
        id: 'msg-question',
        payload: {
          kind: 'user',
          text: 'Could we write a backfill script for the refund totals?',
          facts: EMPTY_USER_FACTS,
        },
      },
    ],
    isRestart: false,
    digestBlock: digest,
  });
  const failures: string[] = [];
  if (!turn.includes('backfill script')) {
    failures.push(
      'turn 2 does not show the finished backfill step, so the Lead can start it a second time',
    );
  }
  if (!turn.includes('d2')) {
    failures.push('turn 2 does not name the delegation that did it, so it cannot be resumed');
  }
  return { failures, metrics: { reAsks: failures.length === 0 ? 0 : 1 } };
};
