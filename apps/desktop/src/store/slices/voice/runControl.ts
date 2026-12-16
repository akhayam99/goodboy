import type { Plan } from '../../../features/commands/plan';
import type { GetFn, RunControlParams } from './types';

type Deps = {
  readonly get: GetFn;
};

type PlanParams = {
  readonly plan: Plan | null;
  readonly kind: 'confirm' | 'clarify';
};

const pendingIndexOf = ({ plan, kind }: PlanParams): number | null => {
  const step = plan?.steps.find((candidate) => candidate.pending?.kind === kind);
  return step === undefined ? null : step.index;
};

export const runControl =
  ({ get }: Deps) =>
  async ({ control, ports }: RunControlParams): Promise<boolean> => {
    const plan = get().voicePlan;
    if (control.kind === 'confirm') {
      const stepIndex = pendingIndexOf({ plan, kind: 'confirm' });
      if (plan === null || stepIndex === null) {
        return false;
      }
      await get().confirmStep({ planId: plan.id, stepIndex });
      return true;
    }
    if (control.kind === 'pick') {
      const stepIndex = pendingIndexOf({ plan, kind: 'clarify' });
      const pending = plan?.steps[stepIndex ?? -1]?.pending;
      const candidateIndex = (control.index ?? 0) - 1;
      if (
        plan === null ||
        stepIndex === null ||
        pending?.kind !== 'clarify' ||
        pending.candidates[candidateIndex] === undefined
      ) {
        return false;
      }
      await get().pickCandidate({ planId: plan.id, stepIndex, candidateIndex });
      return true;
    }
    if (control.kind === 'cancel') {
      if (plan === null || (plan.status !== 'running' && plan.status !== 'needs')) {
        return false;
      }
      await get().cancelPlan({ planId: plan.id });
      return true;
    }
    if (control.kind === 'retry') {
      const failed = plan?.steps.find((step) => step.status === 'failed');
      if (plan === null || plan.status !== 'failed' || failed === undefined) {
        return false;
      }
      await get().retryStep({ planId: plan.id, stepIndex: failed.index });
      return true;
    }
    if (control.kind === 'newTopic') {
      const workspaceId = ports.readWorkspace();
      return workspaceId === null ? false : get().startVoiceTopic({ workspaceId });
    }
    const entry = get().voiceHistory.find(
      (candidate) =>
        (candidate.status === 'done' || candidate.status === 'failed') &&
        candidate.steps.some(
          (step) => step.status === 'done' && (step.undoId !== null || step.inverse !== null),
        ),
    );
    if (entry === undefined) {
      return false;
    }
    await get().undoHistoryEntry({ entryId: entry.id, ports });
    return true;
  };
