import type { MailActions } from '../../hooks/useMailActions';
import type { MailBoard } from '../../view/mailEntryTypes';
import type { MailPileName } from '../../view/mailViewTypes';
import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { MailOpen } from '../mailOpenTypes';
import { MailHiddenRows } from './MailHiddenRows';
import { MailPileRow } from './MailPileRow';

type Props = {
  readonly board: MailBoard;
  readonly isFolded: boolean;
  readonly openPile: MailPileName | null;
  readonly cursor: string | null;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
  readonly onToggle: () => void;
  readonly onTogglePile: (name: MailPileName) => void;
};

export const MailAway = ({
  board,
  isFolded,
  openPile,
  cursor,
  actions,
  onOpen,
  onToggle,
  onTogglePile,
}: Props) => (
  <section aria-label="Put away" className="flex min-w-0 flex-col gap-tight">
    <ZoneHead
      title="Put away"
      count={board.awayCount}
      isFolded={isFolded}
      onToggle={onToggle}
      trailing={
        <span className="truncate text-meta text-faint-foreground">All of it can wait</span>
      }
    />
    {isFolded ? null : (
      <ul className="flex min-w-0 flex-col gap-1">
        {board.piles.map((pile) => (
          <MailPileRow
            key={pile.name}
            pile={pile}
            isOpen={openPile === pile.name}
            cursor={cursor}
            onToggle={() => onTogglePile(pile.name)}
            onHide={() => void actions.hide({ kind: 'pile', value: pile.name })}
            onOpen={onOpen}
          />
        ))}
      </ul>
    )}
    <MailHiddenRows piles={board.hiddenPiles} senders={board.hiddenSenders} actions={actions} />
  </section>
);
