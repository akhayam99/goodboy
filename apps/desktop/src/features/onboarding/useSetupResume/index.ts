import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { resumeSetup } from '../onboardingSettings';
import { setupStopLineOf } from '../setupStopLineOf';

type Params = {
  readonly isMainWindow: boolean;
};

export type SetupResume = {
  readonly label: string;
  readonly resume: () => void;
};

export const useSetupResume = ({ isMainWindow }: Params): SetupResume | null => {
  const { stoppedAt, agentName } = useOnboardingProgress();
  if (!isMainWindow || stoppedAt === null) {
    return null;
  }
  return { label: setupStopLineOf({ stoppedAt, agentName }), resume: resumeSetup };
};
