import { InteractiveRow } from '@goodboy/ui';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import { MailUnreadDot } from '../MailUnreadDot';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly isCursor: boolean;
  readonly onOpen: MailOpen;
};

export const MailPileMail = ({ entry, isCursor, onOpen }: Props) => (
  <li data-mail-row={entry.key} className="flex min-w-0 flex-col">
    <InteractiveRow
      label={`Open ${entry.title}: ${entry.subject}`}
      isSelected={isCursor}
      onOpen={() => onOpen({ entry })}
      className="flex h-9 min-w-0 items-center gap-default px-tight"
    >
      <MailUnreadDot isUnread={entry.row.isUnread} isAtEdge />
      <MailAvatar face={entry.face} size="sm" />
      <span className="w-40 shrink-0 truncate text-ui text-foreground">{entry.title}</span>
      <span className="min-w-0 flex-1 truncate text-ui text-muted-foreground">{entry.subject}</span>
      <span className="shrink-0 text-meta tabular-nums text-faint-foreground">{entry.age}</span>
    </InteractiveRow>
  </li>
);
