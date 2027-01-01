import { Button, IconButton, InteractiveRow, cn } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
import { Check } from '@goodboy/ui/icons';
import { actionIntentOf } from '../../../actions/actionIntentOf';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import { MailUnreadDot } from '../MailUnreadDot';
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
  const { pressedKey, press } = usePressed();
  return (
    <li data-mail-row={entry.key} className="flex min-w-0 flex-col">
      <InteractiveRow
        label={`Open ${entry.title}: ${entry.subject}`}
        isSelected={isCursor}
        onOpen={() => onOpen({ entry })}
        className="flex h-17 min-w-0 items-center gap-default px-default @max-[560px]:gap-tight"
      >
        <MailUnreadDot isUnread={isUnread} />
        <MailAvatar face={entry.face} size="2xl" />
        <span className="flex min-w-0 flex-1 flex-col @max-[560px]:grid @max-[560px]:grid-cols-[auto_minmax(0,1fr)] @max-[560px]:items-center @max-[560px]:gap-x-tight">
          <span className="flex min-w-0 items-center gap-tight @max-[560px]:contents">
            <span
              className={cn(
                'max-w-[50%] shrink-0 truncate text-foreground @max-[560px]:col-span-2 @max-[560px]:max-w-full',
                isUnread ? 'text-heading' : 'text-prose',
              )}
            >
              {entry.title}
            </span>
            <span className="min-w-0 truncate text-ui text-muted-foreground @max-[560px]:hidden">
              {entry.subject}
            </span>
            {entry.due === null ? null : <MailDueChip label={entry.due} />}
          </span>
          <span
            className={cn(
              'truncate text-ui text-muted-foreground',
              entry.due === null && '@max-[560px]:col-span-2',
            )}
          >
            {entry.line}
          </span>
        </span>
        <span className="flex shrink-0 items-center gap-default">
          {entry.action === null ? null : (
            <Button
              variant="secondary"
              intent={actionIntentOf({ verb: entry.action })}
              onClick={() => onOpen({ entry, isActing: true })}
            >
              {entry.action}
            </Button>
          )}
          <span className="w-8 text-right text-meta tabular-nums text-muted-foreground">
            {entry.age}
          </span>
          <span className="flex items-center gap-0.5">
            <MailRowMore entry={entry} actions={actions} onOpen={onOpen} />
            <IconButton
              icon={Check}
              label="Done"
              busy={pressedKey === 'done'}
              onClick={() => void press({ key: 'done', task: () => actions.done({ entry }) })}
            />
          </span>
        </span>
      </InteractiveRow>
    </li>
  );
};
