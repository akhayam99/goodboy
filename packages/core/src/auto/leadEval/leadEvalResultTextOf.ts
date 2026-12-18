import { parseChildClosing } from '../closing';
import { buildDelegationResult, renderDelegationResult } from '../result';
import type { AutoDelegationRole } from '../roles';

type ResultTextParams = {
  readonly role: AutoDelegationRole;
  readonly childText: string;
  readonly isArtifactExpected: boolean;
};

export type LeadEvalResultText = Readonly<{
  outcome: string;
  reason: string | null;
  rendered: string;
}>;

const CHILD = 'agent-eval-1';

export const leadEvalResultTextOf = ({
  role,
  childText,
  isArtifactExpected,
}: ResultTextParams): LeadEvalResultText => {
  const result = buildDelegationResult({
    delegationId: 'd1',
    attemptId: 'attempt-1',
    treeId: 'tree-1',
    generation: 1,
    childAgentId: CHILD,
    role,
    routing: { provider: 'anthropic', model: 'opus', effort: 'high', reason: 'eval' },
    exit: 'ok',
    isTimedOut: false,
    turns: 4,
    durationMs: 60_000,
    closing: parseChildClosing({ text: childText, childAgentId: CHILD }),
    summary: null,
    summarySource: 'child',
    changedFiles: [],
    checks: [],
    artifacts: [],
    artifactPersistence: isArtifactExpected ? 'not_written' : 'not_applicable',
    isArtifactExpected,
    openQuestions: [],
    costUsd: null,
  });
  return {
    outcome: result.outcome,
    reason: result.reason,
    rendered: renderDelegationResult({ result }),
  };
};
