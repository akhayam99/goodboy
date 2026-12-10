import type { MouseEvent, PointerEvent, ReactNode } from 'react';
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
  readonly isGuest?: boolean;
  readonly isOnStage?: boolean;
  readonly place?: PaneSide | null;
  readonly onSelect: () => void;
  readonly onSelectBeside?: () => void;
  readonly onDragStart?: (event: PointerEvent<HTMLButtonElement>) => void;
};

export const PinnedRow = ({
  id,
  title,
  mark,
  markLabel,
  tooltip,
  ariaLabel,
  isCurrent = false,
  isGuest = false,
  isOnStage = false,
  place = null,
  onSelect,
  onSelectBeside,
  onDragStart,
}: Props) => (
  <SelectableRow
    selected={isCurrent}
    ariaCurrent={isCurrent ? 'true' : undefined}
    ariaLabel={ariaLabel}
    title={tooltip}
    tooltipSide="right"
    dataAttributes={{
      'data-shell-rail-item': id,
      'data-pinned-row': isGuest ? 'guest' : 'pinned',
      'data-on-stage': isOnStage,
    }}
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
      isGuest && 'italic',
      isOnStage && !isCurrent && 'bg-foreground/5',
    )}
  >
    <StatusMark mark={mark} {...(markLabel !== undefined && { label: markLabel })} />
    <span className="min-w-0 flex-1 truncate">{title}</span>
    {place === null ? null : <PinnedPlaceGlyph place={place} />}
  </SelectableRow>
);
