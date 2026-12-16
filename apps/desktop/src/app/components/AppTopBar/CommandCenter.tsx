import { Search } from '@goodboy/ui/icons';
import { cn, FOCUS_RING, ICON_SIZE, Kbd, Tooltip, TOP_BAR_CONTROL } from '@goodboy/ui';
import { useCurrentWorkspace } from '../../../store';
import { OPEN_COMMAND_PALETTE_EVENT } from '../../../features/onboarding/openCommandPaletteEvent';
import { shortcutGlyphs } from '../../../shared/keyboard/registry';
import { NAMES } from '../../../shared/utils/names';
import { VoiceAnywhere } from '../../../features/voice/components/VoiceAnywhere';

export const CommandCenter = () => {
  const workspace = useCurrentWorkspace();
  const glyph = shortcutGlyphs('palette.open');
  const place = workspace?.name ?? 'Goodboy';
  const tooltip = `Search or run in ${place}`;

  return (
    <VoiceAnywhere>
      <Tooltip content={tooltip} shortcut="palette.open" side="bottom">
        <button
          type="button"
          onClick={() => window.dispatchEvent(new CustomEvent(OPEN_COMMAND_PALETTE_EVENT))}
          aria-label={`${NAMES.searchOrRun} (${glyph})`}
          className={cn(
            TOP_BAR_CONTROL.height,
            TOP_BAR_CONTROL.radius,
            FOCUS_RING,
            'material-raised flex min-w-0 items-center gap-1 border border-border-soft bg-subtle px-2 in-data-[material=glass]:border-transparent in-data-[material=glass]:bg-(--material-raised-fill) text-chip text-faint-foreground motion-safe:transition-colors hover:border-border hover:text-muted-foreground @min-chrome-labels/topbar:w-50 @min-chrome-wide/topbar:w-70',
          )}
        >
          <Search size={ICON_SIZE.row} aria-hidden className="shrink-0" />
          <span className="hidden min-w-0 flex-1 truncate text-left @min-chrome-labels/topbar:inline">
            {NAMES.searchOrRun}
          </span>
          <Kbd look="inline" aria-hidden className="shrink-0">
            {glyph}
          </Kbd>
        </button>
      </Tooltip>
    </VoiceAnywhere>
  );
};
