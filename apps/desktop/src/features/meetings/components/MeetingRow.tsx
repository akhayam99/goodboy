import { SelectableRow } from '@goodboy/ui';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import { formatDayMonth } from '../../../shared/utils/time/formatDayMonth';
import { joinFacts } from '../../../shared/utils/joinFacts';
import { retentionLineOf } from '../copy/retentionLineOf';
import type { MeetingState } from '../meetingStateOf';
import { MeetingMarks } from './MeetingMarks';

type Props = {
  readonly state: MeetingState;
  readonly onOpen: () => void;
};

export const MeetingRow = ({ state, onOpen }: Props) => (
  <SelectableRow
    selected={false}
    onClick={onOpen}
    ariaLabel={`${state.meeting.titleSnapshot}, ${formatDateTime({ at: state.meeting.startAt })}`}
    className="min-w-0 items-center gap-3 px-3 py-2"
  >
    <span className="flex min-w-0 flex-1 flex-col gap-0.5">
      <span className="truncate text-body text-foreground">{state.meeting.titleSnapshot}</span>
      <span className="truncate text-meta text-muted-foreground">
        {joinFacts({
          facts: [
            formatDateTime({ at: state.meeting.startAt }),
            state.expiresAt === null
              ? null
              : retentionLineOf({ deletedOn: formatDayMonth({ at: state.expiresAt }) }),
          ],
        })}
      </span>
    </span>
    <MeetingMarks marks={state.marks} />
  </SelectableRow>
);
