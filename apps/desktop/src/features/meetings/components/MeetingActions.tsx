import { useMemo } from 'react';
import { ObjectOverflowMenu } from '../../actions/ObjectOverflowMenu';
import type { MeetingMergeChoice, MeetingMergeParams } from '../../actions/types';
import { useAppStore } from '../../../store';
import type { MeetingPageDetail } from '../../../store/slices/meetings/state';
import { formatClock } from '../../../shared/utils/time/formatClock';
import { mergeTargetsOf } from '../merge/mergeTargetsOf';
import { runMerge } from '../merge/runMerge';
import { meetingMarkdownOf } from '../meetingMarkdownOf';
import { speakerNamesOf } from '../transcriptOf';

type Props = {
  readonly detail: MeetingPageDetail;
  readonly onDelete: () => void;
};

export const MeetingActions = ({ detail, onDelete }: Props) => {
  const { state, notes, lines, speakers, report } = detail;
  const states = useAppStore((current) => current.meetingsList);
  const targets = useMemo(
    () => (states === null ? [] : mergeTargetsOf({ meeting: state.meeting, states })),
    [state.meeting, states],
  );
  const mergeChoices = useMemo(
    (): ReadonlyArray<MeetingMergeChoice> =>
      targets.map((target) => ({
        id: target.id,
        label: `${target.titleSnapshot}, ${formatClock({ at: target.startAt })}`,
      })),
    [targets],
  );
  const canDelete = state.transcriptMinutes !== null || state.hasReport;
  const canCopy = canDelete || state.noteCount > 0;

  const onMerge = ({ targetId }: MeetingMergeParams): void => {
    const into = targets.find((target) => target.id === targetId);
    if (into === undefined) {
      return;
    }
    void runMerge({ from: state.meeting, into });
  };

  if (!canCopy && mergeChoices.length === 0) {
    return null;
  }
  return (
    <ObjectOverflowMenu
      label="Meeting actions"
      target={{
        kind: 'meeting',
        canCopy,
        canDelete,
        isTranscribing: state.isTranscribing,
        mergeChoices,
        markdownOf: () =>
          meetingMarkdownOf({
            meeting: state.meeting,
            notes,
            lines,
            names: speakerNamesOf({ speakers }),
            report,
          }),
        onDelete,
        onMerge,
      }}
    />
  );
};
