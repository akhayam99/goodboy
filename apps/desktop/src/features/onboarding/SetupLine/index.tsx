import { Button, ICON_SIZE, IconButton, PANE_RHYTHM, cn } from '@goodboy/ui';
import { X } from '@goodboy/ui/icons';
import { isDirectedScene } from '../../../shared/utils/isDirectedScene';
import { useOnboardingProgress } from '../hooks/useOnboardingProgress';
import { finish } from '../onboardingSettings';
import { useSetupResume } from '../useSetupResume';

type Props = {
  readonly isMainWindow: boolean;
};

export const SetupLine = ({ isMainWindow }: Props) => {
  const { isFinished } = useOnboardingProgress();
  const setup = useSetupResume({ isMainWindow });
  if (isDirectedScene() || isFinished || setup === null) {
    return null;
  }
  return (
    <section
      aria-label="Setup"
      data-slot="setup-line"
      data-rhythm="section"
      className={cn('shrink-0', PANE_RHYTHM.below.section)}
    >
      <div className="flex min-w-0 items-center gap-tight rounded-lg bg-subtle py-2 pr-2 pl-4">
        <p className="min-w-0 flex-1 truncate text-ui text-foreground">{setup.label}</p>
        <Button size="sm" variant="secondary" onClick={setup.resume}>
          Go on
        </Button>
        <IconButton icon={X} iconSize={ICON_SIZE.row} label="Hide setup" onClick={finish} />
      </div>
    </section>
  );
};
