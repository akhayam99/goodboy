import { useMemo, useState } from 'react';
import type { CalendarInfo, CalendarSource, CalendarSourceRef } from '@goodboy/types';
import { Band, Button, ICON_SIZE, InlineConfirm } from '@goodboy/ui';
import { Unlink } from '@goodboy/ui/icons';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { useAppStore } from '../../../store';
import { calendarRoleOf } from '../../../store/slices/calendar/calendarRoleOf';
import { CalendarRoleList } from './CalendarRoleList';
import { CalendarSourceRow } from './CalendarSourceRow';
import { disconnectCalendarSource } from './disconnectCalendarSource';
import { sourceNameOf } from './sourceNameOf';
import { useCalendarList } from './hooks/useCalendarList';

type Props = {
  readonly source: CalendarSource;
};

type CountParams = {
  readonly calendars: ReadonlyArray<CalendarInfo>;
  readonly isLoading: boolean;
};

const countLineOf = ({ calendars, isLoading }: CountParams): string | null => {
  if (isLoading && calendars.length === 0) {
    return null;
  }
  return calendars.length === 1 ? '1 calendar' : `${calendars.length} calendars`;
};

export const ConnectedCalendarSource = ({ source }: Props) => {
  const roles = useAppStore((state) => state.calendarRoles);
  const setCalendarRole = useAppStore((state) => state.setCalendarRole);
  const sources = useMemo<ReadonlyArray<CalendarSourceRef>>(
    () => [{ id: source.id, kind: source.kind }],
    [source.id, source.kind],
  );
  const listing = useCalendarList({ sources });
  const [isConfirming, setIsConfirming] = useState(false);
  const [isRemoving, setIsRemoving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const disconnect = async (): Promise<void> => {
    setIsRemoving(true);
    setError(null);
    const outcome = await disconnectCalendarSource({ source });
    setIsRemoving(false);
    if (outcome.kind === 'failed') {
      setError(outcome.message);
    }
  };

  const facts = joinFacts({
    facts: [
      source.kind === 'ics' ? source.host : null,
      countLineOf({ calendars: listing.calendars, isLoading: listing.isLoading }),
    ],
  });

  return (
    <div data-calendar-source={source.id} className="flex min-w-0 flex-col gap-section">
      <div className="flex min-w-0 flex-col gap-tight">
        <Band variant="card">
          <CalendarSourceRow
            primary={sourceNameOf({ source, isLong: true })}
            secondary={facts}
            action={
              isConfirming ? null : (
                <Button size="sm" variant="ghost-danger" onClick={() => setIsConfirming(true)}>
                  Disconnect
                </Button>
              )
            }
          />
        </Band>
        {isConfirming ? (
          <InlineConfirm
            role="danger"
            icon={<Unlink size={ICON_SIZE.control} aria-hidden />}
            title={`Disconnect ${sourceNameOf({ source })}?`}
            description={
              source.kind === 'ics'
                ? 'Removes the link and its calendars from Goodboy.'
                : 'Removes them from Goodboy. They stay on this Mac.'
            }
            confirmLabel="Disconnect"
            isBusy={isRemoving}
            note={error}
            onConfirm={disconnect}
            onCancel={() => {
              setIsConfirming(false);
              setError(null);
            }}
          />
        ) : null}
      </div>
      <CalendarRoleList
        label="Calendars"
        calendars={listing.calendars}
        failure={listing.error ?? listing.failures[0]?.message ?? null}
        isLoading={listing.isLoading}
        roleOf={({ calendar }) =>
          calendarRoleOf({ roles, sourceId: source.id, calendarId: calendar.id })
        }
        onChange={({ calendar, role }) =>
          void setCalendarRole({ entry: { sourceId: source.id, calendarId: calendar.id, role } })
        }
        onRetry={listing.reload}
      />
    </div>
  );
};
