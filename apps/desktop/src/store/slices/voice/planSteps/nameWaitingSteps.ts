import type { PlanRun } from '../planPorts';
import { patchStep } from '../patchStep';
import type { GetFn, SetFn } from '../types';
import { plainStepOf } from './plainStepOf';

type Params = {
  readonly set: SetFn;
  readonly get: GetFn;
  readonly planId: string;
  readonly afterIndex: number;
  readonly run: PlanRun;
};

export const nameWaitingSteps = async ({
  set,
  get,
  planId,
  afterIndex,
  run,
}: Params): Promise<void> => {
  const plan = get().voicePlan;
  if (plan === null || plan.id !== planId) {
    return;
  }
  const unnamed = plan.steps.filter(
    (step) => step.index > afterIndex && step.status === 'waiting' && step.describe === null,
  );
  for (const step of unnamed) {
    const command = run.ports.commands.find((candidate) => candidate.id === step.commandId);
    if (command === undefined || command.prepare !== undefined) {
      continue;
    }
    const plain = await plainStepOf({ get, step, screen: plan.screen, run });
    if (!run.isCurrent()) {
      return;
    }
    if (plain !== null) {
      const patch = { describe: plain.text, quoted: plain.quoted };
      patchStep({ set, planId, index: step.index, patch });
    }
  }
};
