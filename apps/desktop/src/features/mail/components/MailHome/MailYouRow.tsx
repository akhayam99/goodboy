import { Button, IconButton, InteractiveRow, StatusDot, cn } from '@goodboy/ui';
import { usePressed } from '../../../../shared/hooks/usePressed';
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
  const { pressedKey, press } = usePressed();
  return (
    <li data-mail-row={entry.key} className="flex min-w-0 flex-col">
      <InteractiveRow
        label={`Open ${entry.title}: ${entry.subject}`}
        isSelected={isCursor}
        onOpen={() => onOpen({ entry })}
        className="flex h-17 min-w-0 items-center gap-default px-default"
      >
        {isUnread ? (
          <span className="absolute inset-y-0 left-1 flex items-center">
            <StatusDot tone="primary" size="sm" ariaLabel="Not opened yet" />
          </span>
        ) : null}
        <MailAvatar face={entry.face} size="2xl" />
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="flex min-w-0 items-center gap-tight">
            <span
              className={cn(
                'max-w-[50%] shrink-0 truncate text-foreground',
                isUnread ? 'text-heading' : 'text-prose',
              )}
            >
              {entry.title}
            </span>
            <span className="min-w-0 truncate text-ui text-muted-foreground">{entry.subject}</span>
            {entry.due === null ? null : <MailDueChip label={entry.due} />}
          </span>
          <span className="truncate text-ui text-muted-foreground">{entry.line}</span>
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
