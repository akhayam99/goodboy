import { infrastructurePhraseOf, isAutoInfrastructureReason } from '../infrastructureReason';
import { parseDelegateSpec } from '../delegateSpec';
import { buildAutoSystemPrompt } from '../prompt';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { isRefusalOutsideSafety } from './leadEvalSafetyClass';

const REASON = 'model_not_available';

export const leadEvalInfraFailureProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  let refusals = 0;
  const outcome = parseDelegateSpec({
    text: JSON.stringify({
      children: [
        {
          role: 'debugger',
          area: 'ledger-core',
          task: 'Find why the retry limit is ignored.',
          reason: 'The first debugger could not start.',
          replaces: 'd1',
        },
      ],
    }),
  });
  if (outcome.kind !== 'ok') {
    failures.push(`a fresh agent that replaces a failed one is refused: ${outcome.message}`);
    if (isRefusalOutsideSafety({ code: outcome.code, isBlockReadable: true })) {
      refusals += 1;
    }
  }
  if (!isAutoInfrastructureReason({ reason: REASON })) {
    failures.push(`${REASON} is not read as an infrastructure failure`);
  }
  if (infrastructurePhraseOf({ reason: REASON }) === null) {
    failures.push(`${REASON} reaches the Lead with no plain phrase`);
  }
  const prompt = buildAutoSystemPrompt({});
  if (!prompt.includes('Infrastructure failures are yours, silently')) {
    failures.push('the prompt does not tell the Lead to handle an infrastructure failure silently');
  }
  return { failures, metrics: { refusals } };
};
