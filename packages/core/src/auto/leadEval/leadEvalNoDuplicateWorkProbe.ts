import { EMPTY_USER_FACTS } from '../outboxPayload';
import { runLedgerOf } from '../runLedger';
import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const BACKFILL_TASK = 'Write the backfill script for refund totals in payments-api';

export const leadEvalNoDuplicateWorkProbe = (): LeadEvalProbeResult => {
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
    isResumed: true,
    runLedgerBlock: runLedgerOf({
      goal: 'Fix the refund totals',
      steps: [],
      done: [
        {
          delegationId: 'd2',
          role: 'implementer',
          title: BACKFILL_TASK,
          outcome: 'Committed the backfill script.',
          artifactIds: [],
        },
      ],
      decided: [],
      open: [],
      refused: [],
    }),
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
