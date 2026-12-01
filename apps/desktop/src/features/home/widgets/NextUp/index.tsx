import { useMemo } from 'react';
import { Button, TruncatedText } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { useNow } from '../../../../shared/hooks/useNow';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { actionButtonLookOf } from '../../../actions/actionButtonLookOf';
import { dayStartOf } from '../../../calendar/dayStartOf';
import { joinMeeting } from '../../../calendar/joinMeeting';
import { HOME_WIDGETS, type WidgetSize } from '../../grid/homeWidgets';
import type { HomeFacts } from '../../hooks/useHomeFacts';
import { EmptyLine } from '../../WidgetCard/EmptyLine';
import { WidgetCard } from '../../WidgetCard';
import { WidgetSkeleton } from '../../WidgetCard/WidgetSkeleton';
import { useNextUpEvents } from './hooks/useNextUpEvents';
import { nextUpOf } from './nextUpOf';
import { openCalendarDay } from './openCalendarDay';

type Props = {
  readonly facts: HomeFacts;
  readonly size: WidgetSize;
};

const CLOCK_MS = 30_000;
const JOIN = actionButtonLookOf({ verb: 'Join call', variant: 'primary' });
const JOIN_KEY = 'join-call';

export const NextUp = ({ facts, size }: Props) => {
  const now = useNow(CLOCK_MS);
  const today = dayStartOf({ at: now });
  const roles = useAppStore((state) => state.calendarRoles);
  const { pendingKeys, run } = usePendingAction();
  const { isConnected, loaded, retry } = useNextUpEvents({ today });
  const needsYou = facts.counts.needsYou;
  const next = useMemo(
    () =>
      loaded.status === 'ready' ? nextUpOf({ events: loaded.events, roles, now, needsYou }) : null,
    [loaded, roles, now, needsYou],
  );
  const meeting = next !== null && next.kind === 'meeting' ? next : null;
  const call = meeting === null ? null : meeting.call;
  const link = call === null ? null : call.link;
  const isLoading = facts.isLoading || loaded.status === 'loading';
  const isFailed = isConnected && loaded.status === 'failed';
  const openCalendar = (
    <Button size="xs" variant="quiet" onClick={() => openCalendarDay({ day: today })}>
      Open Calendar
    </Button>
  );
  const footer =
    meeting === null || isLoading ? undefined : (
      <div className="flex items-center gap-2">
        {call === null || link === null ? null : (
          <Button
            size="xs"
            variant={JOIN.variant}
            intent={JOIN.intent}
            isBusy={pendingKeys.has(JOIN_KEY)}
            onClick={() =>
              void run({
                key: JOIN_KEY,
                failureTitle: "Couldn't open the call link",
                task: () => joinMeeting({ link, call }),
              })
            }
          >
            Join call
          </Button>
        )}
        <Button size="xs" variant="quiet" onClick={() => openCalendarDay({ day: meeting.day })}>
          Open day
        </Button>
      </div>
    );
  return (
    <WidgetCard
      id="nextUp"
      title={HOME_WIDGETS.nextUp.title}
      icon={CONCEPT_ICONS.calendar}
      footer={footer}
    >
      {isLoading ? (
        <WidgetSkeleton label="Loading your next meeting" />
      ) : !isConnected ? (
        <EmptyLine text="Connect a calendar to see your next meeting." action={openCalendar} />
      ) : isFailed ? (
        <EmptyLine
          text="Couldn't load your meetings."
          action={
            <Button size="xs" variant="quiet" onClick={retry}>
              Retry
            </Button>
          }
        />
      ) : meeting === null ? (
        <EmptyLine
          text={
            loaded.status === 'ready' && loaded.failedSources > 0
              ? "Goodboy can't read every calendar."
              : 'No meeting left today.'
          }
          action={openCalendar}
        />
      ) : (
        <div className="flex min-w-0 flex-1 flex-col justify-center gap-1">
          <TruncatedText className="text-row text-foreground">{meeting.title}</TruncatedText>
          <span className="truncate text-meta text-muted-foreground tabular-nums">
            {meeting.when}
          </span>
          {size === 'S' ? null : (
            <span className="truncate text-meta text-faint-foreground">{meeting.needs}</span>
          )}
        </div>
      )}
    </WidgetCard>
  );
};
