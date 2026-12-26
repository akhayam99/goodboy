import { lazy, Suspense, useMemo } from 'react';
import { useLateNotes } from '../../../features/capture/hooks/useLateNotes';
import { Pencil } from '@goodboy/ui/icons';
import {
  AnchoredPopover,
  IconButton,
  StatusDot,
  POPOVER_WIDTH_CLASS,
  POPOVER_WIDTH_PX,
  TOP_BAR_CONTROL,
  cn,
  useDropdown,
} from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { NAMES } from '../../../shared/utils/names';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { useShortcut } from '../../../shared/keyboard/useShortcut';
import { PlaceSkeleton } from '../../../shared/components/PlaceSkeleton';

type OpenChange = {
  readonly isOpen: boolean;
};

const loadPanel = () => import('../../../features/capture/components/NotesPanel');

const NotesPanel = lazy(async () => ({ default: (await loadPanel()).NotesPanel }));

export const PenButton = () => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const isOpen = useAppStore((state) => state.notesPanel.isOpen);
  const { isLate, words } = useLateNotes({});
  const control = useMemo(
    () => ({
      isOpen: isOpen && workspaceId !== null,
      onChange: ({ isOpen: isWanted }: OpenChange) => {
        const { openNotes, closeNotes } = useAppStore.getState();
        if (isWanted) {
          openNotes({});
          return;
        }
        closeNotes();
      },
    }),
    [isOpen, workspaceId],
  );
  const dropdown = useDropdown({
    control,
    side: 'bottom',
    align: 'start',
    width: POPOVER_WIDTH_CLASS.studio,
    expectedHeight: 480,
    expectedWidth: POPOVER_WIDTH_PX.studio,
  });
  useShortcut('capture.open', () => dropdown.toggle());

  if (workspaceId === null) {
    return null;
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={NAMES.notes}
      trigger={
        <span data-late-notes={isLate ? '' : undefined} className="relative flex shrink-0">
          <IconButton
            icon={Pencil}
            label={`${NAMES.notes} (${shortcutGlyphs('capture.open')})${isLate ? `, ${words}` : ''}`}
            shortcut="capture.open"
            tooltipSide="bottom"
            size="sm"
            variant="ghost"
            aria-expanded={dropdown.open}
            data-pen-button=""
            className={cn(
              TOP_BAR_CONTROL.square,
              TOP_BAR_CONTROL.radius,
              'shrink-0',
              dropdown.open && 'bg-hover text-foreground',
            )}
            onPointerEnter={() => void loadPanel()}
            onClick={dropdown.toggle}
          />
          {isLate ? (
            <StatusDot
              tone="warning"
              size="sm"
              className="pointer-events-none absolute right-1 top-1"
            />
          ) : null}
        </span>
      }
    >
      <Suspense fallback={<PlaceSkeleton shape="panel" label="Loading your notes" />}>
        <NotesPanel key={workspaceId} workspaceId={workspaceId} />
      </Suspense>
    </AnchoredPopover>
  );
};
