import { CircleHelp } from '@goodboy/ui/icons';
import { IconButton } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { useHelpMark } from '../hooks/useHelpMark';

export const PageGuideButton = () => {
  const isOpen = useAppStore((state) => state.isHelpOpen);
  const toggleHelp = useAppStore((state) => state.toggleHelp);
  const { reason } = useHelpMark();
  return (
    <IconButton
      icon={CircleHelp}
      label={reason === null ? 'Help' : `Help, ${reason}`}
      tooltip="Help"
      shortcut="help.toggle"
      aria-expanded={isOpen}
      mark={reason === null ? undefined : 'dot'}
      size="sm"
      variant="ghost"
      onClick={toggleHelp}
    />
  );
};
