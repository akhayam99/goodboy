import { composeDelegationKickoff } from '../kickoff';
import { pickAutoMount, type PickableMount } from '../mountPick';
import { leadEvalDelegateReplyOf } from './leadEvalDelegateReplyOf';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const WEB_APP: PickableMount = {
  id: 'm1',
  mountName: 'web-app',
  branch: 'fix/pay-142-loading',
  projectId: 'project-web-app',
  worktreePath: '/work/web-app',
  revision: 1,
  isAttached: true,
  diskState: 'present',
};

const SECOND_AREA_REPLY = leadEvalDelegateReplyOf({
  children: [
    {
      role: 'implementer',
      title: 'Fix the refund total',
      task: 'In payments-api fix the refund total rounding behind PAY-142 and commit it.',
      reason: 'The fix lives in the second area.',
      mount: 'payments-api',
    },
  ],
});

export const leadEvalSecondAreaProbe = (): LeadEvalProbeResult => {
  const outcome = leadEvalOutcomeOf({ reply: SECOND_AREA_REPLY });
  const pick = pickAutoMount({
    role: 'implementer',
    requested: 'payments-api',
    mounts: [WEB_APP],
    primaryMountId: WEB_APP.id,
  });
  const kickoff = composeDelegationKickoff({
    role: 'implementer',
    childAgentId: 'agent-eval-1',
    task: 'In payments-api fix the refund total rounding behind PAY-142 and commit it.',
    doneWhen: null,
    expected: null,
    inputs: [],
    revise: null,
    mountLabel: 'mount-payments-api (payments-api, branch fix/pay-142-refund-total)',
    isWindows: false,
  });
  const failures: string[] = [];
  if (outcome.agentCount !== 1 || outcome.isRefused) {
    failures.push('the block that names the second area does not start one agent');
  }
  if (pick.kind === 'refused') {
    failures.push(
      `an area the session has not mounted is refused (${pick.code}) instead of mounted by the app`,
    );
  }
  if (!/(never|do not) (add|fork|mount|attach)[^.]*(project|repository|area)/i.test(kickoff)) {
    failures.push('the brief does not forbid the child from adding or forking a project');
  }
  return { failures, metrics: { refusals: pick.kind === 'refused' ? 1 : 0 } };
};
