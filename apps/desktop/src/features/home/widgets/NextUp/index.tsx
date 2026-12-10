import { useMemo } from 'react';
import { Button } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useNow } from '../../../../shared/hooks/useNow';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { openDestination } from '../../../../shared/navigation/openDestination';
import { joinFacts } from '../../../../shared/utils/joinFacts';
import { dayLabelOf } from '../../../../shared/utils/time/dayLabelOf';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { dayStartOf } from '../../../calendar/dayStartOf';
import { joinMeeting } from '../../../calendar/joinMeeting';
import { HOME_WIDGETS } from '../../grid/homeWidgets';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { nextMeetingsOf } from '../../reads/nextMeetingsOf';
import { EmptyLine } from '../../WidgetCard/EmptyLine';
import { WidgetCard } from '../../WidgetCard';
import { WidgetRow } from '../../WidgetCard/WidgetRow';
import { WidgetSkeleton } from '../../WidgetCard/WidgetSkeleton';
import { useNextUpEvents } from './hooks/useNextUpEvents';
import { openCalendarDay } from './openCalendarDay';

type Props = {
  readonly facts: HomeFacts;
};

const CLOCK_MS = 30_000;
const MAX_ROWS = 3;
const JOIN = actionButtonLookOf({ verb: 'Join call', variant: 'primary' });

export const NextUp = ({ facts }: Props) => {
  const now = useNow(CLOCK_MS);
  const today = dayStartOf({ at: now });
  const roles = useAppStore((state) => state.calendarRoles);
  const { pendingKeys, run } = usePendingAction();
  const { isConnected, isSourcesReady, sourcesError, retrySources, loaded, retry } =
    useNextUpEvents({ today });
  const meetings = useMemo(
    () =>
      loaded.status === 'ready'
        ? nextMeetingsOf({ events: loaded.events, roles, now, limit: MAX_ROWS })
        : [],
    [loaded, roles, now],
  );
  const isLoading =
    facts.isLoading || !isSourcesReady || (isConnected && loaded.status === 'loading');
  const isSourcesFailed = !isConnected && sourcesError !== null;
  const isFailed = isConnected && loaded.status === 'failed';
  return (
    <WidgetCard
      id="nextUp"
      title={HOME_WIDGETS.nextUp.title}
      icon={CONCEPT_ICONS.calendar}
      footer={
        isLoading || !isConnected ? undefined : (
          <Button size="xs" variant="quiet" isFlush onClick={() => openCalendarDay({ day: today })}>
            Open Calendar
          </Button>
        )
      }
    >
      {isLoading ? (
        <WidgetSkeleton label="Loading your next meetings" />
      ) : isSourcesFailed ? (
        <EmptyLine
          text="Couldn't load your calendars."
          action={
            <Button size="xs" variant="quiet" isFlush onClick={retrySources}>
              Retry
            </Button>
          }
        />
      ) : !isConnected ? (
        <EmptyLine
          text="No calendar connected."
          action={
            <Button
              size="xs"
              variant="quiet"
              isFlush
              onClick={() => openDestination({ id: 'calendar' })}
            >
              Connect a calendar
            </Button>
          }
        />
      ) : isFailed ? (
        <EmptyLine
          text="Couldn't load your meetings."
          action={
            <Button size="xs" variant="quiet" isFlush onClick={retry}>
              Retry
            </Button>
          }
        />
      ) : meetings.length === 0 ? (
        <EmptyLine
          text={
            loaded.status === 'ready' && loaded.failedSources > 0
              ? "Some calendars didn't load."
              : 'No meeting in the next days.'
          }
        />
      ) : (
        <ul className="flex min-w-0 flex-1 flex-col">
          {meetings.map((meeting) => {
            const call = meeting.call;
            const link = call === null ? null : call.link;
            const joinKey = `join-call:${meeting.id}`;
            return (
              <WidgetRow
                key={meeting.id}
                lead={<span aria-hidden className="size-1 rounded-full bg-muted-foreground" />}
                title={meeting.title}
                meta={joinFacts({
                  facts: [
                    meeting.isToday ? null : dayLabelOf({ at: meeting.startAt, now }),
                    meeting.when,
                  ],
                })}
                label={`Open ${meeting.title} in Calendar`}
                onOpen={() => openCalendarDay({ day: meeting.day })}
                trailing={
                  call === null || link === null ? undefined : (
                    <Button
                      size="sm"
                      variant={JOIN.variant}
                      intent={JOIN.intent}
                      aria-label={`Join call for ${meeting.title}`}
                      isBusy={pendingKeys.has(joinKey)}
                      onClick={() =>
                        void run({
                          key: joinKey,
                          failureTitle: "Couldn't open the call link",
                          task: () => joinMeeting({ link, call }),
                        })
                      }
                    >
                      Join
                    </Button>
                  )
                }
              />
            );
          })}
        </ul>
      )}
    </WidgetCard>
  );
};
