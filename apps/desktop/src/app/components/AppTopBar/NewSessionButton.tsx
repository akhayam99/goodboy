import { Plus } from '@goodboy/ui/icons';
import { Button, ICON_SIZE, Kbd, StatusDot, Tooltip, TOP_BAR_CONTROL, cn } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { selectSessionDraft } from '../../../store/slices/sessionDraft/selectSessionDraft';
import { hasSessionDraftContent } from '../../../store/slices/sessionDraft/hasSessionDraftContent';
import { requestNewSession } from '../../../features/session/requestNewSession';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { railPlaceOf } from '../../../shared/navigation/railPlaceOf';
import { useColumnPlace } from '../../hooks/useColumnPlace';

const LABEL = 'New session';

export const NewSessionButton = () => {
  const columnPlace = useColumnPlace();
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const hasDraft = useAppStore((state) =>
    workspaceId === null
      ? false
      : hasSessionDraftContent({ draft: selectSessionDraft({ state, workspaceId }) }),
  );
  const glyph = shortcutGlyphs('session.new');
  const isDraftWaiting = hasDraft && railPlaceOf({ place: columnPlace }) !== 'new';
  return (
    <Tooltip
      content={isDraftWaiting ? `${LABEL}, draft in progress` : LABEL}
      shortcut="session.new"
      side="bottom"
    >
      <Button
        variant="secondary"
        size="sm"
        aria-label={isDraftWaiting ? `${LABEL}, draft in progress` : LABEL}
        data-new-session=""
        data-tauri-drag-region="false"
        className={cn(TOP_BAR_CONTROL.height, TOP_BAR_CONTROL.radius, 'shrink-0 px-2 font-normal')}
        onClick={requestNewSession}
      >
        <Plus size={ICON_SIZE.row} aria-hidden />
        <span>{LABEL}</span>
        {isDraftWaiting ? <StatusDot tone="warning" size="sm" /> : null}
        <Kbd aria-hidden className="hidden @min-chrome-wide/topbar:inline">
          {glyph}
        </Kbd>
      </Button>
    </Tooltip>
  );
};
