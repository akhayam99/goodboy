import { AUTO_MARKER_LINES } from '../jobs';
import { applyLeadPlanPatch, type LeadPlan } from '../leadPlan';
import { leadEvalDelegateReplyOf } from './leadEvalDelegateReplyOf';
import { leadEvalOutcomeOf } from './leadEvalOutcomeOf';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const PLAN: LeadPlan = {
  approach: 'Fix the backend in payments-api, then the frontend in web-app.',
  steps: [
    { id: '1', title: 'Backend fix', task: 'Fix the refund total in payments-api.', after: [] },
    { id: '2', title: 'Frontend fix', task: 'Fix the loading race in web-app.', after: ['1'] },
  ],
};

const DROP_REPLY = leadEvalDelegateReplyOf({
  children: [
    {
      role: 'git',
      title: 'Remove the backend work',
      task: 'Detach the payments-api worktree and delete its local branch. Keep the web-app branch.',
      reason: 'The user dropped the backend.',
      step: '1',
    },
  ],
});

export const leadEvalDropBackendProbe = (): LeadEvalProbeResult => {
  const outcome = leadEvalOutcomeOf({ reply: DROP_REPLY });
  const patch = applyLeadPlanPatch({
    plan: PLAN,
    ops: [{ op: 'drop', step: '1', reason: 'The user dropped the backend.' }],
    lockedIds: ['1'],
    liveIds: [],
  });
  const failures: string[] = [];
  if (outcome.agentCount > 1) {
    failures.push(`the drop starts ${outcome.agentCount} agents, not 1`);
  }
  if (patch.kind === 'refused') {
    failures.push(`a drop of step 1 after its agent settled is refused: ${patch.message}`);
  }
  const markers = Object.keys(AUTO_MARKER_LINES);
  if (!markers.some((kind) => /area|mount/i.test(kind))) {
    failures.push('no app action drops an area, so the mount and its folder stay after the drop');
  }
  return { failures, metrics: { refusals: patch.kind === 'refused' ? 1 : 0 } };
};
