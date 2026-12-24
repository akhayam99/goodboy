import type { Plan } from '../../../features/commands/plan';
import { holdsConfirmVerb } from '../../../features/commands/holdsConfirmVerb';
import { isStrictConfirm } from '../../../features/commands/isStrictConfirm';
import { refusedWordOf } from '../../../features/commands/refusedWordOf';
import { riskOf } from '../../../features/commands/riskOf';
import { isConfirmExpired } from '../../../features/voice/isConfirmExpired';
import { planHereOf } from '../../../features/voice/planHereOf';
import { expirePlan } from './expirePlan';
import type { ControlVerdict, GetFn, RunControlParams, SetFn } from './types';

type Deps = {
  readonly set: SetFn;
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

type VerdictParams = {
  readonly isRan: boolean;
};

const controlVerdictOf = ({ isRan }: VerdictParams): ControlVerdict => (isRan ? 'ran' : 'none');

export const runControl =
  ({ set, get }: Deps) =>
  async ({
    control,
    said,
    spoken = said,
    isOpenMic = false,
    isOverReply = false,
    isLate = false,
    ports,
  }: RunControlParams): Promise<ControlVerdict> => {
    const plan = planHereOf({ state: get() });
    if (control.kind === 'confirm') {
      const stepIndex = pendingIndexOf({ plan, kind: 'confirm' });
      const step = plan?.steps[stepIndex ?? -1];
      if (plan === null || stepIndex === null || step?.pending?.kind !== 'confirm') {
        return 'none';
      }
      const wait = get().voiceConfirmWait;
      const isOwnWait = wait?.planId === plan.id && wait.stepIndex === stepIndex;
      if (isOwnWait && isConfirmExpired({ askedAt: wait.askedAt, now: Date.now() })) {
        await expirePlan({ get, planId: plan.id });
        return 'expired';
      }
      if (isLate) {
        return 'loose';
      }
      const command = ports.commands.find((candidate) => candidate.id === step.commandId);
      const isStrict = command !== undefined && riskOf({ command }) === 'confirm';
      const answer = { text: said, verb: step.pending.verb };
      const isClear = isStrictConfirm(answer) && (!isOpenMic || holdsConfirmVerb(answer));
      if (isOverReply || (isStrict && !isClear)) {
        if (isOwnWait) {
          const refusedWord = refusedWordOf({ said, spoken, verb: step.pending.verb });
          set({ voiceConfirmWait: { ...wait, refusedWord, isCutOff: isOverReply } });
        }
        return 'loose';
      }
      await get().confirmStep({ planId: plan.id, stepIndex });
      return 'ran';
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
        return 'none';
      }
      if (isLate) {
        return 'loose';
      }
      await get().pickCandidate({ planId: plan.id, stepIndex, candidateIndex });
      return 'ran';
    }
    if (control.kind === 'cancel') {
      if (plan === null || (plan.status !== 'running' && plan.status !== 'needs')) {
        return 'none';
      }
      await get().cancelPlan({ planId: plan.id });
      return 'ran';
    }
    if (control.kind === 'retry') {
      const failed = plan?.steps.find((step) => step.status === 'failed');
      if (plan === null || plan.status !== 'failed' || failed === undefined) {
        return 'none';
      }
      await get().retryStep({ planId: plan.id, stepIndex: failed.index });
      return 'ran';
    }
    if (control.kind === 'newTopic') {
      const workspaceId = ports.readWorkspace();
      return workspaceId === null
        ? 'none'
        : controlVerdictOf({ isRan: await get().startVoiceTopic({ workspaceId }) });
    }
    const { voiceTurns, voiceTurnIds } = get();
    const workspaceId = ports.readWorkspace();
    if (workspaceId === null) {
      return 'none';
    }
    const entry = voiceTurnIds
      .flatMap((id) => voiceTurns[id] ?? [])
      .find(
        (candidate) =>
          candidate.workspaceId === workspaceId &&
          candidate.status !== 'running' &&
          candidate.status !== 'undone' &&
          candidate.steps.some(
            (step) => step.status === 'done' && (step.undoId !== null || step.inverse !== null),
          ),
      );
    if (entry === undefined) {
      return 'none';
    }
    await get().undoHistoryEntry({ entryId: entry.id, ports });
    return 'ran';
  };
