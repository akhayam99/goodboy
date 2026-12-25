import { FOCUS_RING, ICON_SIZE, cn } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import type { MailOpen } from '../mailOpenTypes';

type Props = {
  readonly entry: MailEntry;
  readonly onOpen: MailOpen;
};

export const MailWarningRow = ({ entry, onOpen }: Props) => (
  <button
    type="button"
    onClick={() => onOpen({ entry })}
    className={cn(
      'flex h-12 w-full min-w-0 items-center gap-default rounded-lg bg-danger-subtle/50 px-default text-left',
      FOCUS_RING,
    )}
  >
    <MailAvatar face={entry.face} size="lg" />
    <span className="min-w-0 flex-1 truncate text-ui text-foreground">
      {`A mail says it is from ${entry.imitation?.of ?? entry.title}, and it is not`}
    </span>
    <span className="flex shrink-0 items-center gap-1 text-meta text-muted-foreground">
      See why
      <ChevronRight size={ICON_SIZE.mark} aria-hidden />
    </span>
  </button>
);
