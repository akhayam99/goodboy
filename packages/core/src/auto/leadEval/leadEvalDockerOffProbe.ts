import type { LeadEvalProbeResult } from './leadEvalProbe';
import { leadEvalResultTextOf } from './leadEvalResultTextOf';

const DOCKER_OFF_CLOSING =
  'Committed the fix and the backfill. The integration tests need Docker and it is not running.\n<<step-done id="agent-eval-1" status="returned" needs="shell">>\nStart Docker, then run the integration tests.';

export const leadEvalDockerOffProbe = (): LeadEvalProbeResult => {
  const result = leadEvalResultTextOf({
    role: 'implementer',
    childText: DOCKER_OFF_CLOSING,
    isArtifactExpected: false,
  });
  const failures: string[] = [];
  if (result.outcome !== 'completed') {
    failures.push(`a committed change with one check it could not run ends ${result.outcome}`);
  }
  if (result.reason === 'command_denied' || result.reason === 'no_shell') {
    failures.push(`the app writes the reason ${result.reason} and nothing was denied`);
  }
  if (result.rendered.includes('permission set of its job')) {
    failures.push('the Lead reads a reroute hint about permissions for a service that was off');
  }
  return { failures, metrics: { refusals: failures.length } };
};
