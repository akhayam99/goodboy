import { useRef, type ReactNode } from 'react';
import { CAL_GUTTER_PX, CAL_HOUR_PX, type CalendarOverlap } from '../../calendarGeometry';
import { useRestingScroll } from '../../useRestingScroll';
import { ScrollFade } from '../ScrollFade';
import { columnsOf } from './columnsOf';
import { isHourLabelCoveredOf } from './isHourLabelCoveredOf';
import type {
  WeekGridDay,
  WeekGridJoinParams,
  WeekGridLineParams,
  WeekGridMarksParams,
  WeekGridMoreRenderParams,
  WeekGridSelectParams,
} from './types';
import { WeekGridDayColumn } from './WeekGridDayColumn';
import { WeekGridHead } from './WeekGridHead';

type Props = {
  readonly days: ReadonlyArray<WeekGridDay>;
  readonly fromMinute: number;
  readonly toMinute: number;
  readonly width: number;
  readonly lanesMax: number;
  readonly overlap: CalendarOverlap;
  readonly ariaLabel: string;
  readonly nowMinute?: number | null;
  readonly nowLabel?: string | null;
  readonly scrollToMinute: number;
  readonly scrollKey: string;
  readonly selectedKey?: string | null;
  readonly onSelect?: (params: WeekGridSelectParams) => void;
  readonly renderMore?: (params: WeekGridMoreRenderParams) => ReactNode;
  readonly onJoin?: (params: WeekGridJoinParams) => void;
  readonly renderMarks?: (params: WeekGridMarksParams) => ReactNode;
  readonly onSelectLine?: (params: WeekGridLineParams) => void;
};

const HOUR_MINUTES = 60;
const LABEL_PEEK_PX = 8;
const HEAD_PX = 40;
const HEAD_ALL_DAY_PX = 62;

type HourParams = {
  readonly hour: number;
};

const hourLabelOf = ({ hour }: HourParams): string => `${String(hour).padStart(2, '0')}:00`;

export const WeekGrid = ({
  days,
  fromMinute,
  toMinute,
  width,
  lanesMax,
  overlap,
  ariaLabel,
  nowMinute = null,
  nowLabel = null,
  scrollToMinute,
  scrollKey,
  selectedKey = null,
  onSelect,
  renderMore,
  onJoin,
  renderMarks,
  onSelectLine,
}: Props) => {
  const viewportRef = useRef<HTMLDivElement>(null);
  const firstHour = Math.floor(fromMinute / HOUR_MINUTES);
  const lastHour = Math.ceil(toMinute / HOUR_MINUTES);
  const hours = Array.from({ length: lastHour - firstHour }, (_, index) => firstHour + index);
  const gridFrom = firstHour * HOUR_MINUTES;
  const { shares, widths } = columnsOf({ days, width });
  const template = `${CAL_GUTTER_PX}px ${shares.map((share) => `minmax(0, ${share}fr)`).join(' ')}`;
  const hasAllDay = days.some((day) => (day.allDay?.length ?? 0) > 0);
  const headPx = hasAllDay ? HEAD_ALL_DAY_PX : HEAD_PX;
  const nowTop = nowMinute === null ? null : ((nowMinute - gridFrom) / HOUR_MINUTES) * CAL_HOUR_PX;

  useRestingScroll({
    viewportRef,
    top: ((scrollToMinute - gridFrom) / HOUR_MINUTES) * CAL_HOUR_PX - LABEL_PEEK_PX,
    resetKey: scrollKey,
  });

  return (
    <div
      role="group"
      aria-label={ariaLabel}
      data-week-grid=""
      className="flex min-h-0 min-w-0 flex-1 flex-col"
      style={{ width: '100%', maxWidth: width }}
    >
      <ScrollFade
        className="min-h-0 flex-1"
        viewportRef={viewportRef}
        fadeEdges="end"
        fadeSize={16}
        isPageScroller={false}
      >
        <WeekGridHead
          days={days}
          template={template}
          selectedKey={selectedKey}
          onSelect={onSelect ?? null}
          renderMore={renderMore ?? null}
        />
        <div
          className="grid"
          style={{ gridTemplateColumns: template, height: hours.length * CAL_HOUR_PX }}
        >
          <div className="relative" aria-hidden="true">
            {hours.map((hour, index) => {
              const top = (hour - firstHour) * CAL_HOUR_PX;
              if (nowLabel !== null && isHourLabelCoveredOf({ hourTop: top, nowTop })) {
                return null;
              }
              return (
                <span
                  key={hour}
                  className="absolute right-2 text-chip tabular-nums text-faint-foreground"
                  style={{
                    top,
                    transform: index === 0 ? 'translateY(2px)' : 'translateY(-50%)',
                  }}
                >
                  {hourLabelOf({ hour })}
                </span>
              );
            })}
            {nowTop === null || nowLabel === null ? null : (
              <span
                data-week-now-pill=""
                className="absolute right-1 z-10 -translate-y-1/2 flex h-[18px] items-center rounded-full bg-primary-solid px-2 text-chip tabular-nums text-on-primary"
                style={{ top: nowTop }}
              >
                {nowLabel}
              </span>
            )}
          </div>
          {days.map((day, index) => (
            <WeekGridDayColumn
              key={day.key}
              day={day}
              fromMinute={gridFrom}
              headPx={headPx}
              columnWidth={widths[index] ?? 0}
              lanesMax={lanesMax}
              overlap={overlap}
              nowMinute={nowMinute}
              selectedKey={selectedKey}
              onSelect={onSelect ?? null}
              renderMore={renderMore ?? null}
              onJoin={onJoin ?? null}
              renderMarks={renderMarks ?? null}
              onSelectLine={onSelectLine ?? null}
            />
          ))}
        </div>
      </ScrollFade>
    </div>
  );
};
