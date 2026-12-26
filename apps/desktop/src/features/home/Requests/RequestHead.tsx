import { Button, StatusMark, TruncatedText } from '@goodboy/ui';
import { attentionMarkOf } from '../../session/attentionMarkOf';
import { useWaitingWho } from '../hooks/useWaitingWho';
import type { WaitingItem } from '../model/waitingOf';

type Props = {
  readonly item: WaitingItem;
  readonly onOpen: () => void;
};

export const RequestHead = ({ item, onOpen }: Props) => {
  const who = useWaitingWho({ item });
  return (
    <div className="flex h-8 min-w-0 items-center gap-tight">
      <StatusMark mark={attentionMarkOf({ reason: item.reason })} />
      {who === item.headline ? null : (
        <TruncatedText className="min-w-0 max-w-1/2 shrink-0 text-ui text-foreground">
          {who}
        </TruncatedText>
      )}
      <Button
        size="sm"
        variant="quiet"
        isFlush
        className="min-w-0"
        aria-label={`Open ${item.title}, where it waits`}
        onClick={onOpen}
      >
        <span dir="auto" className="flex min-w-0">
          <TruncatedText className="min-w-0 text-ui">{item.title}</TruncatedText>
        </span>
      </Button>
    </div>
  );
};
