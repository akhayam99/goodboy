import { Button, FOCUS_RING, IconButton, StatusDot, cn } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import type { MailOpen } from '../mailOpenTypes';
import { MailDueChip } from './MailDueChip';
import { MailRowMore } from './MailRowMore';

type Props = {
  readonly entry: MailEntry;
  readonly isCursor: boolean;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailYouRow = ({ entry, isCursor, actions, onOpen }: Props) => {
  const { isUnread } = entry.row;
  return (
    <li
      data-mail-row={entry.key}
      data-cursor={isCursor ? '' : undefined}
      className={cn(
        'group relative flex h-17 min-w-0 items-center gap-default rounded-md px-default hover:bg-hover',
        isCursor && 'bg-hover',
      )}
    >
      <button
        type="button"
        aria-label={`Open ${entry.title}: ${entry.subject}`}
        onClick={() => onOpen({ entry })}
        className={cn('absolute inset-0 rounded-md', FOCUS_RING)}
      />
      {isUnread ? (
        <span className="pointer-events-none absolute inset-y-0 left-1 flex items-center">
          <StatusDot tone="primary" size="sm" ariaLabel="Not opened yet" />
        </span>
      ) : null}
      <span className="pointer-events-none relative flex shrink-0">
        <MailAvatar face={entry.face} size="2xl" />
      </span>
      <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col">
        <span className="flex min-w-0 items-center gap-tight">
          <span
            className={cn(
              'max-w-[50%] shrink-0 truncate',
              isUnread ? 'text-heading text-foreground' : 'text-prose text-foreground',
            )}
          >
            {entry.title}
          </span>
          <span className="min-w-0 truncate text-ui text-muted-foreground">{entry.subject}</span>
          {entry.due === null ? null : <MailDueChip label={entry.due} />}
        </span>
        <span className="truncate text-ui text-muted-foreground">{entry.line}</span>
      </span>
      <span className="relative flex shrink-0 items-center gap-default">
        {entry.action === null ? null : (
          <Button
            variant="secondary"
            intent={actionIntentOf({ verb: entry.action })}
            onClick={() => onOpen({ entry })}
          >
            {entry.action}
          </Button>
        )}
        <span className="relative flex h-7 w-8 items-center justify-end">
          <span className="text-meta tabular-nums text-muted-foreground group-focus-within:opacity-0 group-hover:opacity-0">
            {entry.age}
          </span>
          <span className="absolute inset-0 flex items-center justify-end opacity-0 group-focus-within:opacity-100 group-hover:opacity-100 has-[[aria-expanded=true]]:opacity-100">
            <MailRowMore entry={entry} actions={actions} onOpen={onOpen} />
          </span>
        </span>
        <IconButton icon={Check} label="Done" onClick={() => void actions.done({ entry })} />
      </span>
    </li>
  );
};
