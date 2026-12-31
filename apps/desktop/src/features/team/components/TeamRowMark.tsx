import type { TeamThreadKey } from '@goodboy/types';
import { ICON_SIZE } from '@goodboy/ui';
import { Eye } from '@goodboy/ui/icons';
import { useTeamAnswerMark } from '../hooks/useTeamAnswerMark';
import { TeamAnswerDot } from './TeamAnswerDot';

type Props = {
  readonly row: TeamThreadKey;
};

export const TeamRowMark = ({ row: { channelId, threadTs } }: Props) => {
  const mark = useTeamAnswerMark({ channelId, threadTs });
  return mark === null ? null : (
    <span data-team-mark={mark} className="flex shrink-0 items-center justify-end gap-1">
      <Eye size={ICON_SIZE.row} aria-hidden className="text-faint-foreground" />
      <TeamAnswerDot mark={mark} />
    </span>
  );
};
