import { EMPTY_USER_FACTS } from '../outboxPayload';
import { leadEvalDeliveryOf } from './leadEvalDeliveryOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

export const leadEvalDecidedFactProbe = (): LeadEvalProbeResult => {
  const rebuilt = leadEvalDeliveryOf({
    rows: [
      {
        id: 'msg-news',
        payload: { kind: 'user', text: 'Go on.', facts: EMPTY_USER_FACTS },
      },
    ],
    isRestart: true,
  });
  const hasDecided = rebuilt.includes('DECIDED');
  return {
    failures: hasDecided
      ? []
      : ['the rebuilt Lead turn has no DECIDED section, so a settled fact can be asked again'],
    metrics: { reAsks: hasDecided ? 0 : 1 },
  };
};
