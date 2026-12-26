import { SelectableRow } from '@goodboy/ui';
import { ObjectMenuTrigger } from '../../actions/ObjectMenuTrigger';
import { formatDateTime } from '../../../shared/utils/time/formatDateTime';
import type { MeetingState } from '../meetingStateOf';
import { storedMeetingTargetOf } from '../storedMeetingTargetOf';
import { MeetingMarks } from './MeetingMarks';

type Props = {
  readonly state: MeetingState;
  readonly onOpen: () => void;
};

export const MeetingRow = ({ state, onOpen }: Props) => (
  <ObjectMenuTrigger
    target={storedMeetingTargetOf({ state })}
    anchorKey={`meeting:${state.meeting.id}`}
  >
    {(menu) => (
      <SelectableRow
        selected={false}
        onClick={onOpen}
        menu={menu}
        dataAttributes={{ 'data-row': state.meeting.id, 'data-meeting-row': '' }}
        ariaLabel={`${state.meeting.titleSnapshot}, ${formatDateTime({ at: state.meeting.startAt })}`}
        className="min-w-0 items-center gap-default px-3 py-2"
      >
        <span className="flex min-w-0 flex-1 flex-col gap-0.5">
          <span className="truncate text-body text-foreground">{state.meeting.titleSnapshot}</span>
          <span className="truncate text-meta text-muted-foreground">
            {formatDateTime({ at: state.meeting.startAt })}
          </span>
        </span>
        <MeetingMarks marks={state.marks} />
      </SelectableRow>
    )}
  </ObjectMenuTrigger>
);
