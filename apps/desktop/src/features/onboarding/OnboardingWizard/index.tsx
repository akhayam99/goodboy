import { FirstLaunch } from './FirstLaunch';
import { useOnboardingWizard } from './useOnboardingWizard';

type Props = {
  readonly isMainWindow?: boolean;
};

export const OnboardingWizard = ({ isMainWindow = true }: Props) => {
  const { isOpen, workspaceId, close } = useOnboardingWizard({ isMainWindow });
  if (!isOpen) {
    return null;
  }
  return <FirstLaunch workspaceId={workspaceId} onClose={close} />;
};
