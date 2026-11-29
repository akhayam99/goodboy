import { useRef } from 'react';
import { CAL_HOUR_PX, CAL_MORE_PX } from '../../calendarGeometry';
import { Button } from '../Button';
import type { MoreChip } from './blockLayoutOf';
import type { WeekGridMoreParams } from './types';

type Props = {
  readonly chip: MoreChip;
  readonly dayKey: string;
  readonly fromMinute: number;
  readonly onMore: (params: WeekGridMoreParams) => void;
};

const HOUR_MINUTES = 60;
const CHIP_HEIGHT_PX = 24;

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
      <Button
        size="xs"
        variant="secondary"
        aria-label={`${chip.keys.length} more at this time`}
        className="w-full px-0 tabular-nums"
        onClick={() => {
          if (itemRef.current !== null) {
            onMore({ dayKey, keys: chip.keys, anchor: itemRef.current });
          }
        }}
      >
        {`+${chip.keys.length}`}
      </Button>
    </li>
  );
};
