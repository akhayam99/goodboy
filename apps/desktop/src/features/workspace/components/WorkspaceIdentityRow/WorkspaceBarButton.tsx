import { IconButton, StatusDot, TOP_BAR_CONTROL, cn, type ShellRailMark } from '@goodboy/ui';
import { WorkspaceTileGlyph } from './WorkspaceTileGlyph';

type Props = {
  readonly label: string;
  readonly tooltip: string;
  readonly mark: Extract<ShellRailMark, { readonly kind: 'dot' }> | null;
  readonly isExpanded: boolean;
  readonly isBusy: boolean;
  readonly onSelect: () => void;
};

export const WorkspaceBarButton = ({
  label,
  tooltip,
  mark,
  isExpanded,
  isBusy,
  onSelect,
}: Props) => (
  <span className="relative flex shrink-0">
    <IconButton
      icon={WorkspaceTileGlyph}
      label={mark === null ? label : `${label}, ${mark.name}`}
      tooltip={mark === null ? tooltip : `${tooltip}, ${mark.name}`}
      shortcut="workspace.switcher"
      tooltipSide="bottom"
      isTooltipSuppressed={isExpanded}
      size="sm"
      variant="ghost"
      busy={isBusy}
      aria-haspopup="dialog"
      aria-expanded={isExpanded}
      data-tauri-drag-region="false"
      className={cn(TOP_BAR_CONTROL.square, TOP_BAR_CONTROL.radius, 'shrink-0')}
      onClick={onSelect}
    />
    {mark === null ? null : (
      <StatusDot
        tone={mark.tone ?? 'unread'}
        size="sm"
        className="pointer-events-none absolute right-0 top-0"
      />
    )}
  </span>
);
