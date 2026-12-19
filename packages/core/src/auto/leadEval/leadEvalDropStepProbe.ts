import { applyLeadPlanPatch, type LeadPlan } from '../leadPlan';
import type { LeadEvalProbeResult } from './leadEvalProbe';

const PLAN: LeadPlan = {
  approach: 'Fix the backend in payments-api, then the frontend in web-app.',
  steps: [
    { id: '1', title: 'Backend fix', task: 'Fix the refund total in payments-api.', after: [] },
    { id: '2', title: 'Frontend fix', task: 'Fix the loading race in web-app.', after: ['1'] },
  ],
};

export const leadEvalDropStepProbe = (): LeadEvalProbeResult => {
  const patch = applyLeadPlanPatch({
    plan: PLAN,
    ops: [{ op: 'drop', step: '1', reason: 'The user dropped the backend.' }],
    lockedIds: ['1'],
    liveIds: [],
  });
  const failures: string[] = [];
  if (patch.kind === 'refused') {
    failures.push(`a drop of step 1 after its agent settled is refused: ${patch.message}`);
  }
  return { failures, metrics: { refusals: patch.kind === 'refused' ? 1 : 0 } };
};
