import type { PlanInputStep } from '../plan';
import type { AnyVoiceCommand } from '../voiceCommand';
import { siteStepOf } from './siteStepOf';

type Params = {
  readonly text: string;
  readonly steps: ReadonlyArray<PlanInputStep>;
  readonly commands: ReadonlyArray<AnyVoiceCommand>;
};

type StepParams = {
  readonly step: PlanInputStep;
};

const isEmptyBrowser = ({ step }: StepParams): boolean =>
  step.commandId === 'dock.open' && step.args.tool === 'browser';

export const retargetSiteSteps = ({
  text,
  steps,
  commands,
}: Params): ReadonlyArray<PlanInputStep> => {
  if (!steps.some((step) => isEmptyBrowser({ step }))) {
    return steps;
  }
  const site = siteStepOf({ text, commands, isWholePhrase: false });
  if (site === null) {
    return steps;
  }
  if (steps.some((step) => step.commandId === site.commandId)) {
    return steps;
  }
  return steps.map((step) =>
    isEmptyBrowser({ step }) ? { ...step, commandId: site.commandId, args: site.args } : step,
  );
};
