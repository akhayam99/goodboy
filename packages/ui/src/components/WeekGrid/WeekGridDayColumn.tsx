import { cn } from '../../cn';
import { CAL_HOUR_PX } from '../../calendarGeometry';
import { blockLayoutOf } from './blockLayoutOf';
import type { ReactNode } from 'react';
import type {
  WeekGridDay,
  WeekGridJoinParams,
  WeekGridMarksParams,
  WeekGridMoreParams,
  WeekGridSelectParams,
} from './types';
import { WeekGridBlockItem } from './WeekGridBlockItem';
import { WeekGridMoreChip } from './WeekGridMoreChip';

type Props = {
  readonly day: WeekGridDay;
  readonly fromMinute: number;
  readonly columnWidth: number;
  readonly lanesMax: number;
  readonly nowMinute: number | null;
  readonly selectedKey: string | null;
  readonly onSelect: ((params: WeekGridSelectParams) => void) | null;
  readonly onMore: ((params: WeekGridMoreParams) => void) | null;
  readonly onJoin: ((params: WeekGridJoinParams) => void) | null;
  readonly renderMarks: ((params: WeekGridMarksParams) => ReactNode) | null;
};

const HOUR_MINUTES = 60;

const NOW_DASHES =
  'repeating-linear-gradient(to right, var(--color-primary-edge) 0, var(--color-primary-edge) 4px, transparent 4px, transparent 8px)';

const NOW_HALO = '0 0 0 1px var(--color-background)';

const HOUR_LINES = `repeating-linear-gradient(to bottom, var(--color-border-soft) 0, var(--color-border-soft) 1px, transparent 1px, transparent ${CAL_HOUR_PX}px)`;

export const WeekGridDayColumn = ({
  day,
  fromMinute,
  columnWidth,
  lanesMax,
  nowMinute,
  selectedKey,
  onSelect,
  onMore,
  onJoin,
  renderMarks,
}: Props) => {
  const layout = blockLayoutOf({ blocks: day.blocks, columnWidth, lanesMax });
  const nowTop =
    nowMinute === null ? null : ((nowMinute - fromMinute) / HOUR_MINUTES) * CAL_HOUR_PX;
  return (
    <section
      aria-label={day.label}
      data-week-day={day.key}
      data-today={day.isToday ? '' : undefined}
      className={cn('relative min-w-0 border-l border-border-soft', day.isWeekend && 'bg-subtle')}
      style={{ backgroundImage: HOUR_LINES }}
    >
      {nowTop === null ? null : (
        <div
          aria-hidden="true"
          data-week-now={day.isToday ? 'today' : 'other'}
          className={cn(
            'pointer-events-none absolute inset-x-0 z-10',
            day.isToday ? 'h-0.5 -translate-y-1/2 bg-primary' : 'h-px',
          )}
          style={{
            top: nowTop,
            ...(day.isToday ? { boxShadow: NOW_HALO } : { backgroundImage: NOW_DASHES }),
          }}
        >
          {day.isToday ? (
            <span
              className="absolute -left-1 top-1/2 size-2 -translate-y-1/2 rounded-full bg-primary"
              style={{ boxShadow: NOW_HALO }}
            />
          ) : null}
        </div>
      )}
      <ul className="absolute inset-0 list-none">
        {day.blocks.map((block) => {
          const place = layout.placed.get(block.key);
          if (place === undefined) {
            return null;
          }
          return (
            <WeekGridBlockItem
              key={block.key}
              block={block}
              place={place}
              fromMinute={fromMinute}
              isSelected={selectedKey === block.key}
              onSelect={onSelect}
              onJoin={onJoin}
              marks={renderMarks === null ? null : renderMarks({ blockKey: block.key })}
            />
          );
        })}
        {onMore === null
          ? null
          : layout.more.map((chip) => (
              <WeekGridMoreChip
                key={chip.key}
                chip={chip}
                dayKey={day.key}
                fromMinute={fromMinute}
                onMore={onMore}
              />
            ))}
      </ul>
    </section>
  );
};
