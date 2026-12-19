import { hostActionsOf } from '../hostActions';
import { canJobEmitMarker } from '../jobs';
import { applyLeadPlanPatch, type LeadPlan } from '../leadPlan';
import type { PickableMount } from '../mountPick';
import { buildMountsLine } from '../mountsLine';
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
      title: 'Drop the backend area',
      task: 'Drop the payments-api area with an area-drop action. Keep the web-app area.',
      reason: 'The user dropped the backend.',
      step: '1',
    },
  ],
});

const GIT_REPLY = '<<area-drop mount="m2">><</area-drop>>';

type MountParams = {
  readonly id: string;
  readonly name: string;
  readonly isAttached: boolean;
};

const pickableMountOf = ({ id, name, isAttached }: MountParams): PickableMount => ({
  id,
  mountName: name,
  branch: `hl/${name}`,
  projectId: `project-${name}`,
  worktreePath: isAttached ? `/work/${name}` : null,
  revision: 1,
  isAttached,
  diskState: isAttached ? 'present' : 'removed',
});

export const leadEvalDropBackendProbe = (): LeadEvalProbeResult => {
  const outcome = leadEvalOutcomeOf({ reply: DROP_REPLY });
  const actions = hostActionsOf({ text: GIT_REPLY });
  const afterDrop = buildMountsLine({
    mounts: [
      pickableMountOf({ id: 'm1', name: 'web-app', isAttached: true }),
      pickableMountOf({ id: 'm2', name: 'payments-api', isAttached: false }),
    ],
  });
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
  if (!actions.some((action) => action.kind === 'dropArea')) {
    failures.push('no app action drops an area, so the mount and its folder stay after the drop');
  }
  if (!canJobEmitMarker({ job: 'git', kind: 'dropArea' })) {
    failures.push('the git job cannot emit the drop');
  }
  if (!afterDrop.includes('web-app') || afterDrop.includes('payments-api')) {
    failures.push(`MOUNTS after the drop does not list web-app only: ${afterDrop}`);
  }
  if (patch.kind === 'refused') {
    failures.push(`a drop of step 1 after its agent settled is refused: ${patch.message}`);
  }
  return { failures, metrics: { refusals: patch.kind === 'refused' ? 1 : 0 } };
};
