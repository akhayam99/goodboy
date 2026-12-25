import { FOCUS_RING, cn } from '@goodboy/ui';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly isCursor: boolean;
  readonly onOpen: MailOpen;
};

export const MailPileMail = ({ entry, isCursor, onOpen }: Props) => (
  <li data-mail-row={entry.key} data-cursor={isCursor ? '' : undefined} className="flex min-w-0">
    <button
      type="button"
      onClick={() => onOpen({ entry })}
      className={cn(
        'flex h-9 w-full min-w-0 items-center gap-default rounded-md px-tight text-left hover:bg-hover',
        isCursor && 'bg-hover',
        FOCUS_RING,
      )}
    >
      <MailAvatar face={entry.face} size="sm" />
      <span className="w-40 shrink-0 truncate text-ui text-foreground">{entry.title}</span>
      <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">{entry.subject}</span>
      <span className="shrink-0 text-meta tabular-nums text-faint-foreground">{entry.age}</span>
    </button>
  </li>
);
