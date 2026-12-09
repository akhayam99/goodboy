import type { ReactNode } from 'react';
import { CAL_HOUR_PX, CAL_MORE_HEIGHT_PX } from '../../calendarGeometry';
import { moreChipLeftOf, moreWidthOf, type MoreChip } from './blockLayoutOf';
import type { WeekGridMoreRenderParams } from './types';
import { WeekGridMoreButton } from './WeekGridMoreButton';

type Props = {
  readonly chip: MoreChip;
  readonly dayKey: string;
  readonly fromMinute: number;
  readonly renderMore: ((params: WeekGridMoreRenderParams) => ReactNode) | null;
};

const HOUR_MINUTES = 60;

export const WeekGridMoreChip = ({ chip, dayKey, fromMinute, renderMore }: Props) => {
  const width = moreWidthOf({ isNarrow: chip.isNarrow });
  return (
    <li
      data-week-more={chip.key}
      className="absolute z-10"
      style={{
        top: ((chip.startMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX,
        left: moreChipLeftOf({ isNarrow: chip.isNarrow }),
        width,
        height: CAL_MORE_HEIGHT_PX,
      }}
    >
      <WeekGridMoreButton
        count={chip.hiddenCount}
        dayKey={dayKey}
        keys={chip.keys}
        ariaLabel={`${chip.hiddenCount} more at this time`}
        names={chip.label}
        width={width}
        renderMore={renderMore}
      />
    </li>
  );
};
