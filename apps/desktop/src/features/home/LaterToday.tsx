import { Bell, Calendar } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../shared/components/RoutingPicker/ProviderGlyph';
import { openDestination } from '../../shared/navigation/openDestination';
import { formatClock } from '../../shared/utils/time/formatClock';
import { PROVIDER_LABEL } from '../providers/providerLabel';
import { HomeRow } from './HomeRow';
import { HomeSection } from './HomeSection';
import { JoinCall } from './JoinCall';
import type { Ahead, AheadRow } from './model/aheadOf';
import type { NextUpEvents } from './hooks/useNextUpEvents';
import { openCalendarDay } from './openCalendarDay';
import { openConnections } from './openConnections';

type Props = {
  readonly ahead: Ahead;
  readonly calendar: NextUpEvents;
  readonly now: number;
};

type RowParams = {
  readonly row: AheadRow;
};

const AHEAD_LIMIT = 4;

const MUTED = 'text-muted-foreground';

const openCalendarPage = (): void => openDestination({ id: 'calendar' });

export const LaterToday = ({ ahead, calendar, now }: Props) => {
  const { isConnected, isSourcesReady, sourcesError, retrySources, loaded, retry } = calendar;
  const isSourcesFailed = !isConnected && sourcesError !== null;
  const isFailed = isSourcesFailed || (isConnected && loaded.status === 'failed');
  const isMissing = isSourcesReady && !isConnected && !isSourcesFailed;
  if (ahead.rows.length === 0 && !isFailed && !isMissing) {
    return null;
  }
  const shown = ahead.rows.slice(0, AHEAD_LIMIT);
  const hidden = ahead.rows.length - shown.length;
  const rowOf = ({ row }: RowParams) => {
    const at = formatClock({ at: row.atMs });
    switch (row.kind) {
      case 'meeting':
        return (
          <HomeRow
            key={row.id}
            lead={<Calendar size={ICON_SIZE.row} aria-hidden className={MUTED} />}
            title={row.meeting.title}
            label={`Open ${row.meeting.title} in Calendar`}
            onOpen={() => openCalendarDay({ day: row.meeting.day })}
            aside={row.meeting.when}
            action={<JoinCall meeting={row.meeting} now={now} />}
          />
        );
      case 'reminder':
        return (
          <HomeRow
            key={row.id}
            lead={<Bell size={ICON_SIZE.row} aria-hidden className={MUTED} />}
            title={row.title}
            label={`Open ${row.title} in Calendar`}
            onOpen={openCalendarPage}
            aside={at}
          />
        );
      case 'provider':
        return (
          <HomeRow
            key={row.id}
            lead={<ProviderGlyph id={row.providerId} size={ICON_SIZE.row} />}
            title={`${PROVIDER_LABEL[row.providerId]} is back`}
            label={`${PROVIDER_LABEL[row.providerId]} is back at ${at}. Open Accounts`}
            onOpen={openConnections}
            aside={at}
          />
        );
      default: {
        const exhaustive: never = row;
        return exhaustive;
      }
    }
  };
  return (
    <HomeSection
      label={ahead.day === 'tomorrow' && shown.length > 0 ? 'Tomorrow' : 'Later today'}
      action={
        isMissing ? (
          <Button size="sm" variant="quiet" isFlush onClick={openCalendarPage}>
            Connect a calendar
          </Button>
        ) : null
      }
    >
      {isFailed ? (
        <span className="flex min-w-0 items-center gap-tight text-ui text-muted-foreground">
          {"The calendar can't be read."}
          <Button size="sm" variant="quiet" onClick={isSourcesFailed ? retrySources : retry}>
            Retry
          </Button>
        </span>
      ) : null}
      {shown.length === 0 ? null : (
        <ul className="flex min-w-0 flex-col">{shown.map((row) => rowOf({ row }))}</ul>
      )}
      {hidden > 0 ? (
        <span className="flex">
          <Button size="sm" variant="quiet" isFlush onClick={openCalendarPage}>
            {`${hidden} more in Calendar`}
          </Button>
        </span>
      ) : null}
    </HomeSection>
  );
};
