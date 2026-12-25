import { FOCUS_RING, IconButton, cn } from '@goodboy/ui';
import { Check } from '@goodboy/ui/icons';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailEntry } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import type { MailOpen } from '../mailOpenTypes';
import { MailTrack } from './MailTrack';

type Props = {
  readonly entry: MailEntry;
  readonly isCursor: boolean;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailKnowCard = ({ entry, isCursor, actions, onOpen }: Props) => {
  const big = entry.fact?.big ?? entry.subject;
  const host = entry.row.sender.name === '' ? entry.row.sender.address : entry.row.sender.name;
  const said = entry.fact === null ? entry.line : entry.fact.small;
  const small = said === entry.title ? `Invite from ${host}` : said;
  const step = entry.fact?.step ?? null;
  return (
    <li
      data-mail-row={entry.key}
      data-cursor={isCursor ? '' : undefined}
      className={cn(
        'relative flex h-32 min-w-0 flex-col justify-between rounded-lg bg-subtle p-default hover:bg-hover',
        isCursor && 'bg-hover',
      )}
    >
      <button
        type="button"
        aria-label={`Open ${entry.title}: ${big}`}
        onClick={() => onOpen({ entry })}
        className={cn('absolute inset-0 rounded-lg', FOCUS_RING)}
      />
      <span className="relative flex min-w-0 items-center gap-tight">
        <span className="pointer-events-none flex shrink-0">
          <MailAvatar face={entry.face} size="lg" />
        </span>
        <span className="pointer-events-none min-w-0 flex-1 truncate text-ui text-foreground">
          {entry.title}
        </span>
        <IconButton icon={Check} label="Done" onClick={() => void actions.done({ entry })} />
      </span>
      <span className="pointer-events-none relative flex min-w-0 flex-col">
        <span className="truncate text-title tabular-nums text-foreground">{big}</span>
        <span className="truncate text-meta text-muted-foreground">{small}</span>
        {step === null ? null : (
          <span className="flex flex-col pt-tight">
            <MailTrack step={step} />
          </span>
        )}
      </span>
    </li>
  );
};
