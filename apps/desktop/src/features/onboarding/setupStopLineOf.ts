import { WIZARD_STEP_LABEL, type WizardStepId } from './OnboardingWizard/wizardSteps';

type Params = {
  readonly stoppedAt: WizardStepId;
  readonly agentName: string | null;
};

export const setupStopLineOf = ({ stoppedAt, agentName }: Params): string => {
  const stop = `Setup stopped at ${WIZARD_STEP_LABEL[stoppedAt]}.`;
  return agentName === null ? stop : `${stop} ${agentName} is ready.`;
};
