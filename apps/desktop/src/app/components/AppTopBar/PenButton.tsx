import { lazy, Suspense } from 'react';
import { Pencil } from '@goodboy/ui/icons';
import { AnchoredPopover, IconButton, TOP_BAR_CONTROL, cn, useDropdown } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { openDestination } from '../../../shared/navigation/openDestination';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { useShortcut } from '../../../shared/keyboard/useShortcut';

const CapturePopover = lazy(async () => ({
  default: (await import('../../../features/capture/components/CapturePopover')).CapturePopover,
}));

const LABEL = 'Jot a todo, note or reminder';

export const PenButton = () => {
  const workspaceId = useAppStore((state) => state.currentWorkspaceId);
  const dropdown = useDropdown({
    side: 'bottom',
    align: 'start',
    expectedHeight: 360,
    expectedWidth: 460,
  });
  useShortcut('capture.open', () => dropdown.toggle());

  if (workspaceId === null) {
    return null;
  }
  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={LABEL}
      className="w-115 max-w-[calc(100vw-1rem)]"
      trigger={
        <IconButton
          icon={Pencil}
          label={`${LABEL} (${shortcutGlyphs('capture.open')})`}
          shortcut="capture.open"
          tooltipSide="bottom"
          size="sm"
          variant="ghost"
          aria-expanded={dropdown.open}
          data-pen-button=""
          className={cn(TOP_BAR_CONTROL.square, TOP_BAR_CONTROL.radius, 'shrink-0')}
          onClick={dropdown.toggle}
        />
      }
    >
      <Suspense fallback={null}>
        <CapturePopover
          workspaceId={workspaceId}
          onSaved={dropdown.close}
          onOpenList={() => {
            dropdown.close();
            openDestination({ id: 'yourList' });
          }}
        />
      </Suspense>
    </AnchoredPopover>
  );
};
