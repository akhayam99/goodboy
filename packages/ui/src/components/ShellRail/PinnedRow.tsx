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
import { SIDEBAR_TEXT_ROW_CLASS } from './sidebarRowClass';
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
  readonly dragLook?: 'slot' | 'lifted' | null;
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
  dragLook = null,
}: Props) => (
  <SelectableRow
    selected={isCurrent && dragLook !== 'slot'}
    selectedLook="place"
    ariaCurrent={isCurrent ? 'page' : undefined}
    ariaLabel={ariaLabel}
    title={tooltip}
    tooltipSide="right"
    dataAttributes={{
      'data-shell-rail-item': id,
      'data-session-row': kind,
      'data-on-stage': isOnStage,
      'data-row': rowKey,
      'data-row-slot': dragLook === 'slot' ? '' : undefined,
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
      SIDEBAR_TEXT_ROW_CLASS,
      'scroll-my-2',
      isOnStage && !isCurrent && dragLook === null && 'bg-hover',
      dragLook === 'slot' && 'row-slot',
      dragLook === 'lifted' && 'row-lift',
    )}
  >
    <span className="min-w-0 flex-1 truncate">{title}</span>
    {place === null ? null : <PinnedPlaceGlyph place={place} />}
    {mark.kind === 'empty' ? null : (
      <StatusMark
        mark={mark}
        className="w-auto min-w-1.5 justify-end"
        {...(markLabel !== undefined && { label: markLabel })}
      />
    )}
  </SelectableRow>
);
