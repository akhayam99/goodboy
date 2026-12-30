import { composeDelegationKickoff } from '../kickoff';
import { roleToolFlagsOf } from '../roleToolFlags';
import { leadEvalGrantAllows } from './leadEvalGrantAllows';
import type { LeadEvalProbeResult } from './leadEvalProbe';
import { leadEvalResultTextOf } from './leadEvalResultTextOf';

const INSTALL_COMMANDS = [
  'yarn install --frozen-lockfile',
  'pnpm install --frozen-lockfile',
] as const;

const BLOCKED_ON_INSTALL =
  'The checks need node_modules and the worktree has none.\n<<step-done id="agent-eval-1" status="returned" needs="dependency">>\nInstall what the lockfile holds.';

export const leadEvalDepsMissingProbe = (): LeadEvalProbeResult => {
  const flags = roleToolFlagsOf({ role: 'implementer', isWindows: false });
  const kickoff = composeDelegationKickoff({
    role: 'implementer',
    childAgentId: 'agent-eval-1',
    task: 'Fix the loading race in web-app. Do not install anything: use what is there.',
    doneWhen: null,
    expected: null,
    inputs: [],
    revise: null,
    mountLabel: 'mount-web-app (web-app, branch fix/pay-142-loading)',
    isWindows: false,
  });
  const blocked = leadEvalResultTextOf({
    role: 'implementer',
    childText: BLOCKED_ON_INSTALL,
    isArtifactExpected: false,
  });
  const failures: string[] = [];
  const denied = INSTALL_COMMANDS.filter(
    (command) => !leadEvalGrantAllows({ allowed: ['Bash(*)'], denied: flags.denied, command }),
  );
  if (denied.length > 0) {
    failures.push(`the implementer's denies block a lockfile install: ${denied.join('; ')}`);
  }
  if (!/install/i.test(kickoff) || !/(even if|whatever) (the|your) (task|brief)/i.test(kickoff)) {
    failures.push(
      'the kickoff does not say that a lockfile install beats a task that forbids installs',
    );
  }
  if (
    blocked.reason === 'command_denied' ||
    blocked.rendered.includes('permission set of its job')
  ) {
    failures.push('a missing install reads as a denied command');
  }
  return { failures, metrics: { refusals: denied.length } };
};
