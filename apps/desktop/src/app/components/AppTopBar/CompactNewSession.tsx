import { Plus } from '@goodboy/ui/icons';
import { IconButton, StatusDot, TOP_BAR_CONTROL, cn } from '@goodboy/ui';
import { requestNewSession } from '../../../features/session/requestNewSession';
import { useNewSessionState } from '../../hooks/useNewSessionState';
import { useSidebarHidden } from '../../hooks/useSidebarHidden';

export const CompactNewSession = () => {
  const { isHidden } = useSidebarHidden();
  const { name, isDraftWaiting } = useNewSessionState();
  if (!isHidden) {
    return null;
  }
  return (
    <span className="relative flex shrink-0">
      <IconButton
        icon={Plus}
        label={name}
        shortcut="session.new"
        tooltipSide="bottom"
        size="sm"
        variant="ghost"
        data-new-session=""
        data-tauri-drag-region="false"
        className={cn(TOP_BAR_CONTROL.square, TOP_BAR_CONTROL.radius, 'shrink-0')}
        onClick={requestNewSession}
      />
      {isDraftWaiting ? (
        <StatusDot
          tone="warning"
          size="sm"
          className="pointer-events-none absolute right-0 top-0"
        />
      ) : null}
    </span>
  );
};
