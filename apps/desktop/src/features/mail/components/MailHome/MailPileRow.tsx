import { Button, FOCUS_RING, ICON_SIZE, cn } from '@goodboy/ui';
import { ChevronRight, EyeOff } from '@goodboy/ui/icons';
import { useState } from 'react';
import type { MailBoardPile } from '../../view/mailEntryTypes';
import { MailAvatar } from '../MailAvatar';
import type { MailOpen } from '../mailOpenTypes';
import { MailPileMail } from './MailPileMail';

type Props = {
  readonly pile: MailBoardPile;
  readonly isOpen: boolean;
  readonly cursor: string | null;
  readonly onToggle: () => void;
  readonly onHide: () => void;
  readonly onOpen: MailOpen;
};

const SHOWN = 3;

export const MailPileRow = ({ pile, isOpen, cursor, onToggle, onHide, onOpen }: Props) => {
  const [isAll, setIsAll] = useState(false);
  const shown = isAll ? pile.entries : pile.entries.slice(0, SHOWN);
  return (
    <li className="flex min-w-0 flex-col">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={onToggle}
        className={cn(
          'relative isolate flex h-10 w-full min-w-0 items-center gap-default rounded-md text-left',
          'before:absolute before:-inset-x-2 before:inset-y-0 before:-z-10 before:rounded-md hover:before:bg-hover',
          FOCUS_RING,
        )}
      >
        <span className="flex w-20 shrink-0 gap-1">
          {pile.faces.map((face) => (
            <MailAvatar key={face.message?.from.address ?? face.name} face={face} size="md" />
          ))}
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-tight">
          <span className="truncate text-ui text-foreground">{pile.label}</span>
          <span className="text-meta tabular-nums text-faint-foreground">{pile.count}</span>
        </span>
        <span className="shrink-0 text-meta tabular-nums text-muted-foreground">{pile.note}</span>
        <ChevronRight
          size={ICON_SIZE.row}
          aria-hidden
          className={cn('shrink-0 text-faint-foreground', isOpen && 'rotate-90')}
        />
      </button>
      {isOpen ? (
        <div className="flex min-w-0 flex-col gap-1 pb-tight">
          <ul className="flex min-w-0 flex-col">
            {shown.map((entry) => (
              <MailPileMail
                key={entry.key}
                entry={entry}
                isCursor={entry.key === cursor}
                onOpen={onOpen}
              />
            ))}
          </ul>
          <div className="flex min-w-0 items-center gap-default px-tight">
            {!isAll && pile.entries.length > SHOWN ? (
              <Button variant="quiet" isFlush onClick={() => setIsAll(true)}>
                {`Show all ${pile.entries.length}`}
              </Button>
            ) : null}
            <Button variant="quiet" isFlush onClick={onHide}>
              <EyeOff size={ICON_SIZE.row} aria-hidden />
              Hide from Mail
            </Button>
          </div>
        </div>
      ) : null}
    </li>
  );
};
