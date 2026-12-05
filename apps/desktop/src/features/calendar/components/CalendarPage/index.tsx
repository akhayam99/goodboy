import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { CAL_RAIL_PX, PageColumn, PaneShell, type WeekGridMoreParams } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { useNow } from '../../../../shared/hooks/useNow';
import { useNowSessions } from '../../../../shared/hooks/useNowSessions';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { openMeetingsPage } from '../../../meetings/openMeetingsPage';
import { useDueReminders } from '../../reminders/ReminderNeedsYouCards/useDueReminders';
import { NAMES } from '../../../../shared/utils/names';
import { PlaceMeaning } from '../../../../shared/components/PlaceMeaning';
import { openPlaceChapter } from '../../../settings/openPlaceChapter';
import { calendarFactsOf } from '../../calendarFactsOf';
import { calendarRowsOf } from '../../calendarRowsOf';
import type { StepDirection } from '../../calendarStepOf';
import type { CalendarView, SelectEventParams } from '../../calendarView';
import { calendarViewOf } from '../../calendarViewOf';
import { dayStartOf } from '../../dayStartOf';
import { hiddenRowsOf } from '../../hiddenRowsOf';
import { useCalendarKeys } from '../../hooks/useCalendarKeys';
import { useCalendarLoad } from '../../hooks/useCalendarLoad';
import { useCalendarSpan } from '../../hooks/useCalendarSpan';
import { stepShownDay } from '../../stepShownDay';
import { CalendarSources } from '../../connect/CalendarSources';
import { CalendarEventDetail } from '../CalendarEventDetail';
import { CalendarBody } from './CalendarBody';
import { CalendarCard } from './CalendarCard';
import { CalendarMonth } from './CalendarMonth';
import { CalendarMoreList } from './CalendarMoreList';
import { CalendarSourcesButton } from './CalendarSourcesButton';
import { CalendarToolbar } from './CalendarToolbar';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type Opened = {
  readonly id: string | null;
  readonly keys: ReadonlyArray<string>;
  readonly anchor: HTMLElement;
};

const CLOCK_MS = 30_000;
const UNMEASURED_WIDTH_PX = 1200;

export const CalendarPage = ({ workspaceId }: Props) => {
  const now = useNow(CLOCK_MS);
  const today = dayStartOf({ at: now });
  const shownDay = useAppStore((state) => state.calendarShownDay);
  const shown = shownDay ?? today;
  const { span, setSpan } = useCalendarSpan({ workspaceId });
  const { isReady, reload } = useCalendarLoad({ now, shown });
  const [opened, setOpened] = useState<Opened | null>(null);
  const [isManaging, setIsManaging] = useState(false);
  const boundsRef = useRef<HTMLDivElement>(null);
  const { ref: widthRef, width } = useElementWidth();
  const sourceCount = useAppStore((state) => state.calendarSources.length);
  const roles = useAppStore((state) => state.calendarRoles);
  const liveEvents = useAppStore((state) => state.calendarDay?.events ?? EMPTY_ARRAY);
  const cancelled = useAppStore((state) => state.calendarDay?.cancelled ?? EMPTY_ARRAY);
  const events = useMemo(() => [...liveEvents, ...cancelled], [liveEvents, cancelled]);
  const { needsYou } = useNowSessions({});
  const rows = useMemo(
    () => calendarRowsOf({ events: liveEvents, roles, now }),
    [liveEvents, roles, now],
  );
  const contentWidth = width ?? UNMEASURED_WIDTH_PX;
  const model = useMemo(
    () => calendarViewOf({ events, roles, now, shown, span, contentWidth }),
    [events, roles, now, shown, span, contentWidth],
  );
  const openManaging = useCallback(() => setIsManaging(true), []);
  const closeManaging = useCallback(() => setIsManaging(false), []);
  const toggleManaging = useCallback(() => setIsManaging((wasManaging) => !wasManaging), []);
  const closeCard = useCallback(() => setOpened(null), []);
  const dueReminders = useDueReminders({});
  const openYourList = useCallback(() => openDestination({ id: 'yourList' }), []);

  const step = useCallback(
    (direction: StepDirection) => stepShownDay({ span, days: model.fit.days, direction, now }),
    [span, model.fit.days, now],
  );
  const goToday = useCallback(() => useAppStore.getState().showCalendarDay({ day: null }), []);
  const pick = useCallback((day: number) => useAppStore.getState().showCalendarDay({ day }), []);
  const openWeekend = useCallback(() => {
    const saturday = dayStartOf({ at: shown, dayOffset: 5 - ((new Date(shown).getDay() + 6) % 7) });
    useAppStore.getState().showCalendarDay({ day: saturday });
    setSpan('day');
  }, [shown, setSpan]);
  useCalendarKeys({ onStep: step, onToday: goToday, onSpan: setSpan, isEnabled: true });

  useEffect(() => {
    setOpened(null);
  }, [shown, span, contentWidth]);

  const select = useCallback(({ id, anchor }: SelectEventParams) => {
    setOpened((current) => (current?.id === id ? null : { id, keys: [], anchor }));
  }, []);
  const more = useCallback(({ keys, anchor }: WeekGridMoreParams) => {
    setOpened({ id: null, keys, anchor });
  }, []);
  const pickFromMore = useCallback((id: string) => {
    setOpened((current) => (current === null ? null : { id, keys: [], anchor: current.anchor }));
  }, []);

  const selectedEvent = events.find((event) => event.id === opened?.id) ?? null;
  const selectedRow = rows.find((row) => row.id === opened?.id) ?? null;
  const moreRows = hiddenRowsOf({ events, roles, keys: opened?.keys ?? [] });
  const rail = model.fit.hasRail ? (
    <aside aria-label="Month" className="shrink-0" style={{ width: CAL_RAIL_PX }}>
      <CalendarMonth shown={shown} now={now} onPick={pick} />
    </aside>
  ) : null;

  const page = (
    <PaneShell
      page="calendar"
      scroll="self"
      title={NAMES.calendar}
      description={<PlaceMeaning place="calendar" onOpenGuide={openPlaceChapter} />}
      meta={calendarFactsOf({ rows, now })}
      toolbar={
        <CalendarToolbar
          span={span}
          onSpan={(next: CalendarView) => setSpan(next)}
          rangeLabel={model.rangeLabel}
          hasMonthRail={model.fit.hasRail}
          shown={shown}
          now={now}
          onStep={step}
          onToday={goToday}
          onPick={pick}
          weekendNote={model.weekendNote}
          onOpenWeekend={openWeekend}
          yourListCount={dueReminders.length}
          onOpenYourList={openYourList}
          onOpenMeetings={openMeetingsPage}
          sources={
            isReady && sourceCount > 0 ? (
              <CalendarSourcesButton isOpen={isManaging} onToggle={toggleManaging} />
            ) : null
          }
        />
      }
    >
      <div
        ref={boundsRef}
        data-calendar-page=""
        className="relative flex min-h-0 min-w-0 flex-1 flex-col"
      >
        <PageColumn width="full" className="flex min-h-0 flex-1 flex-col pb-3">
          <div ref={widthRef} className="flex min-h-0 min-w-0 flex-1 flex-col gap-3">
            {isManaging && sourceCount > 0 ? <CalendarSources onClose={closeManaging} /> : null}
            <CalendarBody
              span={span}
              isReady={isReady}
              onRetry={reload}
              onConnected={openManaging}
              onChooseCalendars={openManaging}
              events={events}
              shown={shown}
              model={model}
              rail={rail}
              selectedId={opened?.id ?? null}
              onSelect={select}
              onMore={more}
            />
          </div>
        </PageColumn>
        {opened !== null && selectedEvent !== null ? (
          <CalendarCard
            anchor={opened.anchor}
            boundsRef={boundsRef}
            label="Event"
            onClose={closeCard}
          >
            <CalendarEventDetail
              event={selectedEvent}
              row={selectedRow}
              roles={roles}
              needsYou={needsYou}
              now={now}
              onClose={closeCard}
            />
          </CalendarCard>
        ) : null}
        {opened !== null && opened.id === null && moreRows.length > 0 ? (
          <CalendarCard
            anchor={opened.anchor}
            boundsRef={boundsRef}
            label="More at this time"
            onClose={closeCard}
          >
            <CalendarMoreList rows={moreRows} onPick={pickFromMore} />
          </CalendarCard>
        ) : null}
      </div>
    </PaneShell>
  );

  return <StudioDetail>{page}</StudioDetail>;
};
