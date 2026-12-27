import { useCallback, useEffect, useMemo, useState } from 'react';
import { PageColumn, PaneShell, calendarFitOf } from '@goodboy/ui';
import type { WorkspaceId } from '@goodboy/types';
import { EMPTY_ARRAY, useAppStore } from '../../../../store';
import { useElementWidth } from '../../../../shared/hooks/useElementWidth';
import { useNow } from '../../../../shared/hooks/useNow';
import { StudioDetail } from '../../../../shared/components/StudioShell/StudioDetail';
import { NAMES } from '../../../../shared/utils/names';
import type { StepDirection } from '../../calendarStepOf';
import type { CalendarView } from '../../calendarView';
import { captureDoneSinceOf } from '../../../capture/captureDoneSinceOf';
import { calendarViewOf } from '../../calendarViewOf';
import { dayStartOf } from '../../dayStartOf';
import { useCalendarDrawers } from '../../hooks/useCalendarDrawers';
import { useCalendarKeys } from '../../hooks/useCalendarKeys';
import { useCalendarLoad } from '../../hooks/useCalendarLoad';
import { useCalendarSpan } from '../../hooks/useCalendarSpan';
import { nowNextOf } from '../../nowNextOf';
import { stepShownDay } from '../../stepShownDay';
import { CalendarBody } from './CalendarBody';
import { CalendarSourcesButton } from './CalendarSourcesButton';
import { CalendarToolbar } from './CalendarToolbar';
import { PageGuideButton } from '../../../../features/help/PageGuideButton';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const CLOCK_MS = 30_000;
const UNMEASURED_WIDTH_PX = 1200;

export const CalendarPage = ({ workspaceId }: Props) => {
  const now = useNow(CLOCK_MS);
  const today = dayStartOf({ at: now });
  const shownDay = useAppStore((state) => state.calendarShownDay);
  const shown = shownDay ?? today;
  const { span, setSpan } = useCalendarSpan({ workspaceId });
  const { ref: widthRef, width } = useElementWidth();
  const contentWidth = width ?? UNMEASURED_WIDTH_PX;
  const fit = calendarFitOf({ contentWidth, span });
  const { isReady, reload } = useCalendarLoad({ now, shown, days: fit.days });
  useEffect(() => {
    useAppStore.getState().showCalendarDays({ days: fit.days });
    return () => useAppStore.getState().showCalendarDays({ days: null });
  }, [fit.days]);
  const [isSourcesRequested, setIsSourcesRequested] = useState(false);
  const { selectedId, openEvent, openAdd, isMeetingsOpen, toggleMeetings } = useCalendarDrawers();
  const sourceCount = useAppStore((state) => state.calendarSources.length);
  const roles = useAppStore((state) => state.calendarRoles);
  const liveEvents = useAppStore((state) => state.calendarDay?.events ?? EMPTY_ARRAY);
  const cancelled = useAppStore((state) => state.calendarDay?.cancelled ?? EMPTY_ARRAY);
  const events = useMemo(() => [...liveEvents, ...cancelled], [liveEvents, cancelled]);
  const adhoc = useAppStore((state) => state.meetingsList ?? EMPTY_ARRAY);
  const loadMeetings = useAppStore((state) => state.loadMeetings);
  const isRecording = adhoc.some((state) => state.isTranscribing);
  useEffect(() => {
    void loadMeetings();
  }, [loadMeetings, isRecording, shown]);
  useEffect(() => {
    void useAppStore
      .getState()
      .loadCaptureEntries({ workspaceId, doneSince: captureDoneSinceOf({ now: Date.now() }) });
  }, [workspaceId]);
  const entries = useAppStore((state) => state.captureEntries);
  const notes = useMemo(
    () => entries.filter((entry) => entry.workspaceId === workspaceId),
    [entries, workspaceId],
  );
  const model = useMemo(
    () => calendarViewOf({ events, roles, adhoc, notes, now, shown, span, contentWidth }),
    [events, roles, adhoc, notes, now, shown, span, contentWidth],
  );
  const isTodayShown = model.days.some((day) => day.isToday);
  const nowNext = useMemo(
    () => (isTodayShown ? nowNextOf({ events: liveEvents, roles, now }) : null),
    [isTodayShown, liveEvents, roles, now],
  );
  const requestSources = useCallback(() => setIsSourcesRequested(true), []);
  const clearSourcesRequest = useCallback(() => setIsSourcesRequested(false), []);

  const step = useCallback(
    (direction: StepDirection) => stepShownDay({ days: fit.days, direction, now }),
    [fit.days, now],
  );
  const goToday = useCallback(() => useAppStore.getState().showCalendarDay({ day: null }), []);
  const pick = useCallback((day: number) => useAppStore.getState().showCalendarDay({ day }), []);
  useCalendarKeys({ onStep: step, onToday: goToday, onSpan: setSpan, isEnabled: true });

  const page = (
    <PaneShell
      page="calendar"
      scroll="self"
      headerRhythm="section"
      title={NAMES.calendar}
      actions={
        <CalendarToolbar
          span={span}
          onSpan={(next: CalendarView) => setSpan(next)}
          rangeLabel={model.rangeLabel}
          shortRange={model.shortRange}
          shown={shown}
          now={now}
          onStep={step}
          onToday={goToday}
          onPick={pick}
          days={fit.days}
          isMeetingsOpen={isMeetingsOpen}
          onToggleMeetings={toggleMeetings}
          sources={
            isReady && sourceCount > 0 ? (
              <CalendarSourcesButton
                isOpenRequested={isSourcesRequested}
                onOpenHandled={clearSourcesRequest}
                onAdd={openAdd}
              />
            ) : null
          }
        />
      }
      guide={<PageGuideButton />}
    >
      <div data-calendar-page="" className="relative flex min-h-0 min-w-0 flex-1 flex-col">
        <PageColumn width="full" className="flex min-h-0 flex-1 flex-col pb-default">
          <div ref={widthRef} className="flex min-h-0 min-w-0 flex-1 flex-col gap-default">
            <CalendarBody
              span={span}
              isReady={isReady}
              onRetry={reload}
              onConnected={requestSources}
              onChooseCalendars={requestSources}
              events={events}
              notes={notes}
              shown={shown}
              model={model}
              nowNext={nowNext}
              selectedId={selectedId}
              onSelect={openEvent}
            />
          </div>
        </PageColumn>
      </div>
    </PaneShell>
  );

  return <StudioDetail>{page}</StudioDetail>;
};
