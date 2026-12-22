import { Eye } from '@goodboy/ui/icons';
import { ICON_SIZE } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { formatClock } from '../../../../shared/utils/time/formatClock';

type Props = {
  readonly id: string;
};

export const WatchTurn = ({ id }: Props) => {
  const turn = useAppStore((state) => state.voiceTurns[id]);
  if (turn === undefined || turn.origin !== 'watch') {
    return null;
  }
  const place = turn.place.label === '' ? null : `you are on ${turn.place.label}`;
  return (
    <div data-voice-watch-turn="" className="flex min-w-0 flex-col gap-tight">
      <div className="flex min-w-0 items-center gap-tight text-meta text-faint-foreground">
        <Eye size={ICON_SIZE.row} className="shrink-0 text-info" aria-hidden />
        <span className="tabular-nums">{formatClock({ at: turn.createdAt })}</span>
        {place === null ? null : <span className="truncate">· {place}</span>}
      </div>
      <p className="text-prose text-foreground">{turn.said}</p>
    </div>
  );
};
