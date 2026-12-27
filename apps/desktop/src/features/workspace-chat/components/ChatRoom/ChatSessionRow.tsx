import { Button, StatusDot } from '@goodboy/ui';
import { useNow } from '../../../../shared/hooks/useNow';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { knownStageOf } from '../../../session/session-stage';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import type { ChatSessionEntry } from '../../chatSessionEntries';

type Props = {
  readonly entry: ChatSessionEntry;
  readonly onOpen: () => void;
};

const ORIGIN: Record<ChatSessionEntry['link']['kind'], string> = {
  new: 'started from this chat',
  add: 'added from this chat',
};

export const ChatSessionRow = ({ entry, onOpen }: Props) => {
  const title = sessionTitle({ session: entry.session });
  const now = useNow(30_000);
  const age = formatAge({ from: entry.link.createdAt, now });
  const { label, tone } = knownStageOf({ info: entry.info });
  return (
    <div className="flex items-center gap-tight rounded-md p-2 hover:bg-hover">
      <StatusDot tone={tone} pulsing={entry.info?.stage === 'running'} ariaLabel={label} />
      <div className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-meta text-foreground">{title}</span>
        <span className="truncate text-meta text-faint-foreground">
          {[label, `${ORIGIN[entry.link.kind]} ${age}`.trim()].join(' · ')}
        </span>
      </div>
      <Button variant="secondary" size="sm" aria-label={`Open ${title}`} onClick={onOpen}>
        Open
      </Button>
    </div>
  );
};
