import { useRef } from 'react';
import { CAL_MORE_PX } from '../../calendarGeometry';
import { Button } from '../Button';
import { Tooltip } from '../Tooltip';
import { listOf } from './listOf';
import type { WeekGridAllDay, WeekGridMoreParams } from './types';

type Props = {
  readonly dayKey: string;
  readonly items: ReadonlyArray<WeekGridAllDay>;
  readonly onMore: ((params: WeekGridMoreParams) => void) | null;
};

const COUNT_CLASSES =
  'flex h-5 shrink-0 items-center justify-center rounded-md border border-border-soft text-chip tabular-nums text-muted-foreground';

export const WeekGridAllDayMore = ({ dayKey, items, onMore }: Props) => {
  const itemRef = useRef<HTMLLIElement>(null);
  const label = `${items.length} more all day`;
  const names = listOf({ items: items.map((item) => item.title) });
  return (
    <li ref={itemRef} data-week-all-day-more={dayKey} className="flex shrink-0">
      {onMore === null ? (
        <Tooltip content={names} anchorClassName="shrink-0">
          <span
            aria-label={label}
            role="img"
            className={COUNT_CLASSES}
            style={{ width: CAL_MORE_PX }}
          >
            {`+${items.length}`}
          </span>
        </Tooltip>
      ) : (
        <Tooltip content={names} anchorClassName="shrink-0">
          <Button
            size="xs"
            variant="secondary"
            aria-label={label}
            className="px-0 tabular-nums"
            style={{ width: CAL_MORE_PX }}
            onClick={() => {
              if (itemRef.current !== null) {
                onMore({ dayKey, keys: items.map((item) => item.key), anchor: itemRef.current });
              }
            }}
          >
            {`+${items.length}`}
          </Button>
        </Tooltip>
      )}
    </li>
  );
};
