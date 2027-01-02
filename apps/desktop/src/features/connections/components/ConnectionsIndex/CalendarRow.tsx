import { useState } from 'react';
import type { CalendarSource } from '@goodboy/types';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { usePendingAction } from '../../../../shared/hooks/usePendingAction';
import { useAppStore } from '../../../../store';
import { MacAccessLostNotice } from '../../../calendar/connect/MacAccessLostNotice';
import { ConnectedCalendarSource } from '../../../calendar/connect/ConnectedCalendarSource';
import { sourceNameOf } from '../../../calendar/connect/sourceNameOf';
import { rereadCalendarDay } from '../../../calendar/rereadCalendarDay';
import { calendarStateOf } from '../../model/calendarStateOf';
import { AccountListRow } from './AccountListRow';

type Props = {
  readonly source: CalendarSource;
};

const READ_ONLY = 'Read, never changed';

const RETRY_KEY = 'calendar-read';

export const CalendarRow = ({ source }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const { pendingKeys, run } = usePendingAction();
  const failure = useAppStore(
    (state) =>
      state.calendarDay?.failedSources.find((entry) => entry.sourceId === source.id) ?? null,
  );
  const isAccessOff = failure?.kind === 'no_access';
  const Icon = CONCEPT_ICONS.calendar;
  return (
    <AccountListRow
      id={source.id}
      glyph={<Icon size={ICON_SIZE.control} aria-hidden />}
      name={sourceNameOf({ source, isLong: true })}
      detail={source.host === null ? READ_ONLY : `${source.host} · ${READ_ONLY}`}
      state={calendarStateOf({ failure })}
      action={
        failure === null || isAccessOff ? null : (
          <Button
            size="sm"
            variant="secondary"
            isBusy={pendingKeys.has(RETRY_KEY)}
            busyLabel="Reading"
            onClick={() =>
              void run({
                key: RETRY_KEY,
                failureTitle: "Couldn't read the calendar",
                task: rereadCalendarDay,
              })
            }
          >
            Retry
          </Button>
        )
      }
      under={
        isOpen || isAccessOff ? (
          <div className="flex min-w-0 flex-col gap-default">
            {isAccessOff ? <MacAccessLostNotice onReconnected={rereadCalendarDay} /> : null}
            {isOpen ? <ConnectedCalendarSource source={source} /> : null}
          </div>
        ) : null
      }
      onOpen={() => setIsOpen(!isOpen)}
    />
  );
};
