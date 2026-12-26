import type { MeetingActionTarget, MeetingMergeChoice } from '../actions/types';
import { formatClock } from '../../shared/utils/time/formatClock';
import type { MeetingState } from './meetingStateOf';
import { mergeTargetsOf } from './merge/mergeTargetsOf';
import { runMerge } from './merge/runMerge';

type Params = {
  readonly state: MeetingState;
  readonly states: ReadonlyArray<MeetingState> | null;
  readonly markdownOf: MeetingActionTarget['markdownOf'];
  readonly onDelete: () => void;
};

export const meetingTargetOf = ({
  state,
  states,
  markdownOf,
  onDelete,
}: Params): MeetingActionTarget | null => {
  const targets = states === null ? [] : mergeTargetsOf({ meeting: state.meeting, states });
  const canDelete = state.transcriptMinutes !== null || state.hasReport;
  const canCopy = canDelete || state.noteCount > 0;
  if (!canCopy && targets.length === 0) {
    return null;
  }
  return {
    kind: 'meeting',
    canCopy,
    canDelete,
    isTranscribing: state.isTranscribing,
    mergeChoices: targets.map((target): MeetingMergeChoice => ({
      id: target.id,
      label: `${target.titleSnapshot}, ${formatClock({ at: target.startAt })}`,
    })),
    markdownOf,
    onDelete,
    onMerge: ({ targetId }) => {
      const into = targets.find((target) => target.id === targetId);
      if (into !== undefined) {
        void runMerge({ from: state.meeting, into });
      }
    },
  };
};
