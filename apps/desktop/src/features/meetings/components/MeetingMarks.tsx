import { Tooltip } from '@goodboy/ui';
import type { MeetingMark } from '../meetingMarksOf';
import { MeetingMarkIcon } from './MeetingMarkIcon';

type Props = {
  readonly marks: ReadonlyArray<MeetingMark>;
};

export const MeetingMarks = ({ marks }: Props) => {
  if (marks.length === 0) {
    return null;
  }
  return (
    <span data-meeting-marks="" className="flex shrink-0 items-center gap-1 text-faint-foreground">
      {marks.map((mark) => (
        <Tooltip key={mark.kind} content={mark.label}>
          <span
            role="img"
            aria-label={mark.label}
            data-meeting-mark={mark.kind}
            className="flex size-4 items-center justify-center"
          >
            <MeetingMarkIcon kind={mark.kind} />
          </span>
        </Tooltip>
      ))}
    </span>
  );
};
