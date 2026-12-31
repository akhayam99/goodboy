import type { TeamThreadKey } from '@goodboy/types';
import { Button, cn, ICON_SIZE } from '@goodboy/ui';
import { Eye } from '@goodboy/ui/icons';
import type { Ref } from 'react';
import { useTeamAnswerMark } from '../../hooks/useTeamAnswerMark';
import { TeamAnswerDot } from '../TeamAnswerDot';

type Props = {
  readonly thread: TeamThreadKey;
  readonly isBeside: boolean;
  readonly ref: Ref<HTMLButtonElement>;
  readonly onAsk: () => void;
};

export const TeamAskButton = ({ thread, isBeside, ref, onAsk }: Props) => {
  const mark = useTeamAnswerMark(thread);
  return (
    <Button
      ref={ref}
      size="md"
      variant="secondary"
      className={cn(
        'min-w-0 max-w-full rounded-lg',
        isBeside && 'h-auto shrink-0 self-stretch @max-[380px]:self-end @max-[380px]:py-tight',
      )}
      onMouseDown={(event) => event.preventDefault()}
      onClick={onAsk}
    >
      <Eye size={ICON_SIZE.control} aria-hidden className="shrink-0" />
      <span className="min-w-0 truncate">Ask, only you see it</span>
      {mark === null ? null : <TeamAnswerDot mark={mark} />}
    </Button>
  );
};
