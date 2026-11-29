import { Chip } from '@goodboy/ui';
import type { MeetingChip } from '../meetingChipsOf';

type Props = {
  readonly chips: ReadonlyArray<MeetingChip>;
};

export const MeetingChips = ({ chips }: Props) => {
  if (chips.length === 0) {
    return null;
  }
  return (
    <span data-meeting-chips="" className="flex min-w-0 flex-wrap items-center gap-1">
      {chips.map((chip) => (
        <Chip
          key={chip.key}
          tone={chip.isLive ? 'danger' : 'neutral'}
          kind="state"
          label={chip.text}
          testId={`meeting-chip-${chip.key}`}
        />
      ))}
    </span>
  );
};
