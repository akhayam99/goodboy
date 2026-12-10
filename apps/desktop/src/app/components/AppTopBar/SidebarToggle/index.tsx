import { PanelLeftClose, PanelLeftOpen } from '@goodboy/ui/icons';
import { IconButton, TOP_BAR_CONTROL, cn } from '@goodboy/ui';
import { useShortcut } from '../../../../shared/keyboard/useShortcut';
import { useSidebarHidden } from '../../../hooks/useSidebarHidden';

export const SidebarToggle = () => {
  const { isHidden, toggle, show } = useSidebarHidden();
  useShortcut('sessions.toggle', show, isHidden);
  return (
    <IconButton
      icon={isHidden ? PanelLeftOpen : PanelLeftClose}
      label={isHidden ? 'Show the sidebar' : 'Hide the sidebar'}
      tooltipSide="bottom"
      size="sm"
      variant="ghost"
      aria-pressed={!isHidden}
      data-sidebar-hide=""
      className={cn(TOP_BAR_CONTROL.square, TOP_BAR_CONTROL.radius, 'shrink-0')}
      onClick={toggle}
    />
  );
};
