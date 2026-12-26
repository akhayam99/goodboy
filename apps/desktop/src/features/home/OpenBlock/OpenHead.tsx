import { Button, StatusMark } from '@goodboy/ui';
import { attentionMarkOf } from '../../session/attentionMarkOf';
import { formatSpan } from '../../../shared/utils/time/formatSpan';
import type { WaitingItem } from '../model/waitingOf';

type Props = {
  readonly item: WaitingItem;
  readonly asker: string | null;
  readonly now: number;
  readonly onOpen: () => void;
};

export const OpenHead = ({ item, asker, now, onOpen }: Props) => {
  const age = formatSpan({ from: item.since, to: now });
  return (
    <div className="flex min-w-0 items-center gap-tight">
      <StatusMark mark={attentionMarkOf({ reason: item.reason })} />
      {asker === null ? null : (
        <span className="shrink-0 text-meta text-muted-foreground">{asker}</span>
      )}
      <Button
        size="sm"
        variant="quiet"
        isFlush
        className="min-w-0"
        aria-label={`Open ${item.title}, where it waits`}
        onClick={onOpen}
      >
        <span className="min-w-0 truncate">{item.title}</span>
      </Button>
      <span className="min-w-0 flex-1" />
      {age === '' || item.reason === 'pr-approved' ? null : (
        <span className="shrink-0 text-meta tabular-nums text-faint-foreground">
          {`Waits ${age}`}
        </span>
      )}
    </div>
  );
};
