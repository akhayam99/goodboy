import { Bell, Calendar } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import { ProviderGlyph } from '../../../shared/components/RoutingPicker/ProviderGlyph';
import { NAMES } from '../../../shared/utils/names';
import { useAppStore } from '../../../store';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { actionButtonLookOf } from '../../actions/actionButtonLookOf';
import { PROVIDER_LABEL } from '../../providers/providerLabel';
import { useJoinMeeting } from '../hooks/useJoinMeeting';
import type { AheadRow } from '../model/aheadOf';
import { openCalendarDay } from '../openCalendarDay';
import { openConnections } from '../openConnections';
import { HomeRow } from './HomeRow';

type Props = {
  readonly row: AheadRow;
  readonly now: number;
};

const JOIN_BEFORE_MS = 20 * 60_000;

const JOIN = actionButtonLookOf({ verb: 'Join call', variant: 'secondary' });

const MUTED = 'text-muted-foreground';

export const AheadRowView = ({ row, now }: Props) => {
  const { join, isJoining } = useJoinMeeting({});
  const at = formatClock({ at: row.atMs });
  switch (row.kind) {
    case 'meeting': {
      const { meeting } = row;
      const canJoin =
        meeting.call !== null &&
        meeting.call.link !== null &&
        meeting.startAt - now <= JOIN_BEFORE_MS;
      return (
        <HomeRow
          lead={<Calendar size={ICON_SIZE.row} aria-hidden className={MUTED} />}
          title={meeting.title}
          label={`Open ${meeting.title} in Calendar`}
          onOpen={() => openCalendarDay({ day: meeting.day })}
          aside={meeting.when}
          action={
            canJoin ? (
              <Button
                size="sm"
                variant={JOIN.variant}
                intent={JOIN.intent}
                aria-label={`Join call for ${meeting.title}`}
                isBusy={isJoining({ meeting })}
                onClick={() => join({ meeting })}
              >
                Join call
              </Button>
            ) : null
          }
        />
      );
    }
    case 'reminder':
      return (
        <HomeRow
          lead={<Bell size={ICON_SIZE.row} aria-hidden className={MUTED} />}
          title={row.title}
          label={`Open ${row.title} in ${NAMES.notes}`}
          onOpen={() => useAppStore.getState().openNotes({ entryId: row.reminderId })}
          aside={at}
        />
      );
    case 'provider':
      return (
        <HomeRow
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
