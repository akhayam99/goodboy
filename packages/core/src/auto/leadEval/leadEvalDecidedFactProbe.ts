import { EMPTY_USER_FACTS } from '../outboxPayload';
import { runLedgerOf } from '../runLedger';
import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const DECIDED_FACT = 'D3 Refund totals are computed in payments-api, never in web-app';

export const leadEvalDecidedFactProbe = (): LeadEvalProbeResult => {
  const rebuilt = leadEvalDeliveryOf({
    rows: [
      {
        id: 'msg-news',
        payload: { kind: 'user', text: 'Go on.', facts: EMPTY_USER_FACTS },
      },
    ],
    isRestart: true,
    runLedgerBlock: runLedgerOf({
      goal: 'Fix the refund totals',
      steps: [],
      done: [],
      decided: [DECIDED_FACT],
      open: [],
      refused: [],
    }),
  });
  const failures: string[] = [];
  if (!rebuilt.includes(`DECIDED BY THE USER\n- ${DECIDED_FACT}`)) {
    failures.push(
      'the rebuilt Lead turn has no DECIDED line, so a settled fact can be asked again',
    );
  }
  if (rebuilt.indexOf('RUN LEDGER') < rebuilt.indexOf('MESSAGES FROM THE USER')) {
    failures.push('the run ledger does not come last in the rebuilt Lead turn');
  }
  return { failures, metrics: { reAsks: failures.length === 0 ? 0 : 1 } };
};
