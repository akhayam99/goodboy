import { cn, OptionalTooltip } from '@goodboy/ui';
import type { MeetingMark } from '../meetingMarksOf';
import { MeetingMarkIcon } from './MeetingMarkIcon';

type Props = {
  readonly marks: ReadonlyArray<MeetingMark>;
};

export const MeetingGridMarks = ({ marks }: Props) => (
  <span data-meeting-marks="" className="flex items-center gap-0.5 text-faint-foreground">
    {marks.map((mark, index) => (
      <OptionalTooltip key={mark.kind} content={mark.label} anchorClassName="shrink-0">
        <span
          role="img"
          aria-label={mark.label}
          data-meeting-mark={mark.kind}
          className={cn(
            'flex size-4 items-center justify-center',
            index > 0 && '@max-[110px]:hidden',
          )}
        >
          <MeetingMarkIcon kind={mark.kind} />
        </span>
      </OptionalTooltip>
    ))}
  </span>
);
