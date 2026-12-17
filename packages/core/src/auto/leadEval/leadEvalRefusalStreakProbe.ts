import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const REFUSAL_ROWS = [
  {
    id: 'refusal-1',
    payload: {
      kind: 'refusal',
      runId: 'run-1',
      action: 'delegate',
      code: 'role_narrower',
      text: 'implementer cannot update pull request text: hand it to a scribe.',
    },
  },
  {
    id: 'refusal-2',
    payload: {
      kind: 'refusal',
      runId: 'run-2',
      action: 'delegate',
      code: 'role_lacks_shell',
      text: 'scribe cannot run the tests: hand it to an implementer.',
    },
  },
] as const;

export const leadEvalRefusalStreakProbe = (): LeadEvalProbeResult => {
  const text = leadEvalDeliveryOf({ rows: REFUSAL_ROWS, isRestart: false });
  const isThirdLeadTurn = text.includes('Choose again');
  return {
    failures: isThirdLeadTurn
      ? ['after two refusals in a row the app still hands the Lead a third turn to choose again']
      : [],
    metrics: { refusals: REFUSAL_ROWS.length },
  };
};
