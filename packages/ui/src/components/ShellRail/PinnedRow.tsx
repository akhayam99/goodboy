import type {
  KeyboardEventHandler,
  MouseEvent,
  MouseEventHandler,
  PointerEvent,
  ReactNode,
} from 'react';
import { cn } from '../../cn';
import type { PaneSide } from '../../pane/paneTree';
import { PinnedPlaceGlyph } from './PinnedPlaceGlyph';
import { SelectableRow } from '../SelectableRow';
import { StatusMark } from '../StatusMark';
import type { StatusMarkSpec } from '../StatusMark/statusMarkSpec';

type Props = {
  readonly id: string;
  readonly title: ReactNode;
  readonly mark: StatusMarkSpec;
  readonly markLabel?: string;
  readonly tooltip?: string;
  readonly ariaLabel?: string;
  readonly isCurrent?: boolean;
  readonly kind?: 'pinned' | 'open';
  readonly isOnStage?: boolean;
  readonly place?: PaneSide | null;
  readonly onSelect: () => void;
  readonly onSelectBeside?: () => void;
  readonly onDragStart?: (event: PointerEvent<HTMLButtonElement>) => void;
  readonly onKeyDown?: KeyboardEventHandler<HTMLElement>;
  readonly menu?: {
    readonly onContextMenu: MouseEventHandler<HTMLElement>;
    readonly onKeyDown: KeyboardEventHandler<HTMLElement>;
  };
  readonly rowKey?: string;
};

export const PinnedRow = ({
  id,
  title,
  mark,
  markLabel,
  tooltip,
  ariaLabel,
  isCurrent = false,
  kind = 'pinned',
  isOnStage = false,
  place = null,
  onSelect,
  onSelectBeside,
  onDragStart,
  onKeyDown,
  menu,
  rowKey,
}: Props) => (
  <SelectableRow
    selected={isCurrent}
    ariaCurrent={isCurrent ? 'true' : undefined}
    ariaLabel={ariaLabel}
    title={tooltip}
    tooltipSide="right"
    dataAttributes={{
      'data-shell-rail-item': id,
      'data-session-row': kind,
      'data-on-stage': isOnStage,
      'data-row': rowKey,
    }}
    {...(menu !== undefined && { menu })}
    {...(onKeyDown !== undefined && { onKeyDown })}
    onClickEvent={(event: MouseEvent<HTMLButtonElement>) => {
      if (event.altKey && onSelectBeside !== undefined) {
        onSelectBeside();
        return;
      }
      onSelect();
    }}
    onPointerDown={onDragStart}
    className={cn(
      'h-8 shrink-0 items-center gap-tight px-2 text-ui',
      isOnStage && !isCurrent && 'bg-hover',
    )}
  >
    <StatusMark mark={mark} {...(markLabel !== undefined && { label: markLabel })} />
    <span className="min-w-0 flex-1 truncate">{title}</span>
    {place === null ? null : <PinnedPlaceGlyph place={place} />}
  </SelectableRow>
);
