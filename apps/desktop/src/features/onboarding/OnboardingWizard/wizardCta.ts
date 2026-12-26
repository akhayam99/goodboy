import type { WizardMode, WizardStepId } from './wizardSteps';

export type WizardCta = {
  readonly primary: string | null;
  readonly skip: string | null;
  readonly reason: string | null;
};

const RETRY_LABEL = 'Retry';

const AGENT_GATE_REASON = 'Get one agent ready to continue.';
const AGENT_CHOICE_REASON = 'Make one agent the default to continue.';

type Params = {
  readonly step: WizardStepId;
  readonly mode: WizardMode;
  readonly readyCount: number;
  readonly hasFailed: boolean;
  readonly isDefaultOpen?: boolean;
};

const cta = ({ primary, skip = null, reason = null }: Partial<WizardCta>): WizardCta => ({
  primary: primary ?? null,
  skip,
  reason,
});

export const wizardCta = ({
  step,
  mode,
  readyCount,
  hasFailed,
  isDefaultOpen = false,
}: Params): WizardCta => {
  switch (step) {
    case 'agents':
      if (hasFailed) {
        return cta({ primary: RETRY_LABEL });
      }
      if (readyCount === 0) {
        return cta({ primary: 'Continue', reason: AGENT_GATE_REASON });
      }
      return cta({ primary: 'Continue', reason: isDefaultOpen ? AGENT_CHOICE_REASON : null });
    case 'workspace':
      return cta({});
    case 'tools':
      return cta({ primary: mode === 'single' ? 'Done' : 'Continue' });
    case 'first-session':
      return cta({ primary: 'Start', skip: 'Skip' });
    default: {
      const exhaustive: never = step;
      return exhaustive;
    }
  }
};
