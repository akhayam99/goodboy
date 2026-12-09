import type { ReactNode } from 'react';
import { CAL_MORE_WIDE_PX } from '../../calendarGeometry';
import { listOf } from './listOf';
import type { WeekGridAllDay, WeekGridMoreRenderParams } from './types';
import { WeekGridMoreButton } from './WeekGridMoreButton';

type Props = {
  readonly dayKey: string;
  readonly items: ReadonlyArray<WeekGridAllDay>;
  readonly renderMore: ((params: WeekGridMoreRenderParams) => ReactNode) | null;
};

export const WeekGridAllDayMore = ({ dayKey, items, renderMore }: Props) => (
  <li data-week-all-day-more={dayKey} className="flex shrink-0">
    <WeekGridMoreButton
      count={items.length}
      dayKey={dayKey}
      keys={items.map((item) => item.key)}
      ariaLabel={`${items.length} more all day`}
      names={listOf({ items: items.map((item) => item.title) })}
      width={CAL_MORE_WIDE_PX}
      renderMore={renderMore}
    />
  </li>
);
