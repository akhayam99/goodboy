import { useRef } from 'react';
import { cn } from '../../cn';
import { CAL_HOUR_PX, CAL_MORE_PX } from '../../calendarGeometry';
import { FOCUS_RING } from '../../focusRing';
import type { MoreChip } from './blockLayoutOf';
import type { WeekGridMoreParams } from './types';

type Props = {
  readonly chip: MoreChip;
  readonly dayKey: string;
  readonly fromMinute: number;
  readonly onMore: (params: WeekGridMoreParams) => void;
};

const HOUR_MINUTES = 60;
const CHIP_HEIGHT_PX = 22;

export const WeekGridMoreChip = ({ chip, dayKey, fromMinute, onMore }: Props) => {
  const itemRef = useRef<HTMLLIElement>(null);
  return (
    <li
      ref={itemRef}
      data-week-more={chip.key}
      className="absolute"
      style={{
        top: ((chip.startMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX,
        left: chip.left,
        width: CAL_MORE_PX,
        height: CHIP_HEIGHT_PX,
        zIndex: chip.level + 1,
      }}
    >
      <button
        type="button"
        aria-label={`${chip.keys.length} more at this time`}
        className={cn(
          'flex h-full w-full cursor-pointer items-center justify-center rounded-md border border-border-soft bg-elevated text-chip tabular-nums text-foreground hover:border-border',
          FOCUS_RING,
        )}
        onClick={() => {
          if (itemRef.current !== null) {
            onMore({ dayKey, keys: chip.keys, anchor: itemRef.current });
          }
        }}
      >
        {`+${chip.keys.length}`}
      </button>
    </li>
  );
};
