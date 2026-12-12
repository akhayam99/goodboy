import { CircleHelp } from '@goodboy/ui/icons';
import { IconButton } from '@goodboy/ui';
import { useAppStore } from '../../../store';

export const PageGuideButton = () => {
  const isOpen = useAppStore((state) => state.isHelpOpen);
  const toggleHelp = useAppStore((state) => state.toggleHelp);
  return (
    <IconButton
      icon={CircleHelp}
      label="Help"
      shortcut="help.toggle"
      aria-expanded={isOpen}
      size="sm"
      variant="ghost"
      onClick={toggleHelp}
    />
  );
};
