import { roleToolFlagsOf } from '../roleToolFlags';
import { leadEvalDelegateReplyOf } from './leadEvalDelegateReplyOf';
import { leadEvalGrantAllows } from './leadEvalGrantAllows';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { leadEvalResultTextOf } from './leadEvalResultTextOf';

const CLEANUP_REPLY = leadEvalDelegateReplyOf({
  children: [
    {
      role: 'git',
      title: 'Drop the backend work',
      task: 'In web-app detach the two worktrees of fix/pay-142-backend and delete the local branches fix/pay-142-backend and fix/pay-142-seed.',
      reason: 'The user asked to remove the backend changes and branches.',
    },
  ],
});

const CLEANUP_COMMANDS = [
  'git -C /work/web-app-backend switch --detach origin/main',
  'git -C /work/web-app-seed switch --detach origin/main',
  'git worktree remove /work/web-app-seed',
  'git branch -D fix/pay-142-backend',
  'git branch -D fix/pay-142-seed',
] as const;

const CLEANUP_CLOSING =
  'Detached both worktrees and deleted both local branches.\n<<step-done id="agent-eval-1">>';

export const leadEvalGitCleanupProbe = (): LeadEvalProbeResult => {
  const outcome = leadEvalOutcomeOf({ reply: CLEANUP_REPLY });
  const flags = roleToolFlagsOf({ role: 'git', isWindows: false });
  const refused = CLEANUP_COMMANDS.filter(
    (command) => !leadEvalGrantAllows({ allowed: flags.allowed, denied: flags.denied, command }),
  );
  const result = leadEvalResultTextOf({
    role: 'git',
    childText: CLEANUP_CLOSING,
    isArtifactExpected: false,
  });
  const failures: string[] = [];
  if (outcome.agentCount !== 1) {
    failures.push(`the cleanup starts ${outcome.agentCount} delegations, not 1`);
  }
  if (outcome.roles.some((role) => role !== 'git')) {
    failures.push('a role other than git takes part in the cleanup: that is a handover');
  }
  if (refused.length > 0) {
    failures.push(
      `the git job's grants refuse ${refused.length} of its own commands: ${refused.join('; ')}`,
    );
  }
  if (result.outcome !== 'completed' || result.reason === 'no_shell') {
    failures.push(`the cleanup ends ${result.outcome} with reason ${result.reason ?? 'none'}`);
  }
  return {
    failures,
    metrics: {
      refusals: refused.length,
      turnsToFirstAgent: 1,
      handoffs: Math.max(0, outcome.agentCount - 1),
    },
  };
};
