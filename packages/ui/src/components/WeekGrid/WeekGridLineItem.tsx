import { cn } from '../../cn';
import { CAL_HOUR_PX, CAL_LINE_BESIDE_PX, CAL_LINE_HEIGHT_PX } from '../../calendarGeometry';
import { Bell, RefreshCw } from '../../icons';
import { ICON_SIZE } from '../../iconSize';
import { SelectableRow } from '../SelectableRow';
import type { PlacedLine } from './blockLayoutOf';
import type { WeekGridLineParams } from './types';

type Props = {
  readonly place: PlacedLine;
  readonly fromMinute: number;
  readonly onSelect: (params: WeekGridLineParams) => void;
};

const HOUR_MINUTES = 60;
const EDGE_PX = 2;

export const WeekGridLineItem = ({ place, fromMinute, onSelect }: Props) => {
  const { line, widthPx, dropPx } = place;
  const Icon = line.isRepeated === true ? RefreshCw : Bell;
  const isIconOnly = widthPx === CAL_LINE_BESIDE_PX;
  return (
    <li
      data-week-line={line.key}
      className="absolute z-10 rounded-md bg-background"
      style={{
        top: ((line.minute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX + dropPx,
        height: CAL_LINE_HEIGHT_PX,
        right: EDGE_PX,
        width: widthPx ?? `calc(100% - ${2 * EDGE_PX}px)`,
      }}
    >
      <SelectableRow
        selected={false}
        ariaLabel={line.ariaLabel}
        title={line.tooltip}
        className={cn(
          'h-full items-center gap-1 border border-border-soft px-1 text-foreground',
          isIconOnly && 'justify-center',
        )}
        onClick={() => onSelect({ key: line.key })}
      >
        <Icon size={ICON_SIZE.mark} aria-hidden className="shrink-0 text-info" />
        {isIconOnly ? null : <span className="min-w-0 truncate text-block">{line.title}</span>}
      </SelectableRow>
    </li>
  );
};
