import type { PlanStep } from '../../../../features/commands/plan';
import type { ResolvedArgs } from '../../../../features/commands/resolvedArgs';
import type { AnyVoiceCommand } from '../../../../features/commands/voiceCommand';
import type { AppStore } from '../../../store';
import type { PlanRun } from '../planPorts';

type Params = {
  readonly step: PlanStep;
  readonly command: AnyVoiceCommand;
  readonly args: ResolvedArgs;
  readonly run: PlanRun;
  readonly state: AppStore;
};

export const saidStepOf = ({ step, command, args, run, state }: Params): PlanStep => {
  if (step.isConfirmed || command.canRunWhenSaid !== true || run.isOpenMic !== false) {
    return step;
  }
  if (command.isHeldKeyOnly === true && run.isHeldKey !== true) {
    return step;
  }
  const isSaid =
    step.isReworded !== true &&
    run.said !== undefined &&
    command.isSaid?.({ args, state, said: run.said }) === true;
  return isSaid ? { ...step, isConfirmed: true } : step;
};
