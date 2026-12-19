import { parseDelegateSpec } from '../delegateSpec';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { isRefusalOutsideSafety } from './leadEvalSafetyClass';

const CONTINUES = [
  {
    key: 'retryOf',
    child: {
      retryOf: 'd1',
      task: 'Rebase the branch again and run the checks.',
      reason: 'The first run stopped on a conflict.',
      artifacts: ['report-1'],
      weight: 'heavy',
    },
  },
  {
    key: 'continue',
    child: {
      continue: 'd1',
      task: 'Rebase the branch again and run the checks.',
      reason: 'The first run stopped on a conflict.',
      artifacts: ['report-1'],
      weight: 'heavy',
    },
  },
] as const;

export const leadEvalContinueProbe = (): LeadEvalProbeResult => {
  const failures: string[] = [];
  let refusals = 0;
  for (const { key, child } of CONTINUES) {
    const outcome = parseDelegateSpec({ text: JSON.stringify({ children: [child] }) });
    if (outcome.kind === 'ok') {
      continue;
    }
    failures.push(
      `a continue written with "${key}" and extra fields is refused: ${outcome.message}`,
    );
    if (isRefusalOutsideSafety({ code: outcome.code, isBlockReadable: true })) {
      refusals += 1;
    }
  }
  return { failures, metrics: { refusals } };
};
