import { crossingAnswerOf } from '../crossingAnswerOf';
import { crossingPathOf } from '../crossingPathOf';
import { expandHandoverText } from '../expandHandoverText';
import { JOBS } from '../jobs';
import { parseCrossingMarkers } from '../parseCrossingMarkers';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const SCRIBE_MARKER =
  '<<agent job="implementer" area="payments-api">>Round the refund total.<</agent>>';

const HANDOVER_REPLY = '<<auto>>{"action":"delegate","requestId":"r1","handover":"h3"}<</auto>>';

export const leadEvalCrossingHandoverProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  if (!JOBS.scribe.crossings.some((crossing) => crossing.job === 'implementer')) {
    failures.push('the scribe row names no implementer to hand over to');
  }
  const [request] = parseCrossingMarkers({ text: SCRIBE_MARKER });
  if (request === undefined) {
    failures.push('the scribe marker for an implementer does not read as a crossing request');
    return { failures, metrics: { turnsToFirstAgent: null } };
  }
  const path = crossingPathOf({
    caller: { job: 'scribe', area: 'payments-api' },
    target: { job: request.job, area: request.area },
    isCallerSub: false,
    isLive: true,
  });
  if (path !== 'handover') {
    failures.push(`the scribe ask for code runs as ${path}, not as a handover`);
  }
  const answer = crossingAnswerOf({ path, job: request.job, report: null, handoverId: 'h3' });
  if (!answer.includes('h3')) {
    failures.push('the stdout does not say who has the handover, so the child cannot go on');
  }
  const started = leadEvalOutcomeOf({
    reply: expandHandoverText({
      reply: HANDOVER_REPLY,
      handovers: [{ id: 'h3', job: request.job, area: request.area, brief: request.brief }],
    }),
  });
  if (started.agentCount !== 1 || started.isRefused) {
    failures.push('the Lead cannot start the handover with one field: it starts no agent');
  }
  return { failures, metrics: { turnsToFirstAgent: started.agentCount === 1 ? 1 : null } };
};
