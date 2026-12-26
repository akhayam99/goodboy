import { Search } from '@goodboy/ui/icons';
import { cn, FOCUS_RING, ICON_SIZE, Kbd, Tooltip, TOP_BAR_PILL } from '@goodboy/ui';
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
            TOP_BAR_PILL,
            FOCUS_RING,
            'motion-safe:transition-colors hover:bg-hover hover:text-foreground',
          )}
        >
          <Search size={ICON_SIZE.row} aria-hidden className="shrink-0" />
          <span className="hidden min-w-0 flex-1 truncate text-left @min-chrome-labels/topbar:inline">
            {NAMES.searchOrRun}
          </span>
          <Kbd look="inline" aria-hidden className="shrink-0 text-muted-foreground">
            {glyph}
          </Kbd>
        </button>
      </Tooltip>
    </VoiceAnywhere>
  );
};
