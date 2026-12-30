import type { MailActions } from '../../hooks/useMailActions';
import type { MailBoard, MailOpenPile } from '../../view/mailEntryTypes';
import { mailPileShownOf } from '../../view/mailPileShownOf';
import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { MailOpen } from '../mailOpenTypes';
import { MailHiddenRows } from './MailHiddenRows';
import { MailPileRow } from './MailPileRow';

type Props = {
  readonly board: MailBoard;
  readonly isFolded: boolean;
  readonly openPile: MailOpenPile | null;
  readonly cursor: string | null;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
  readonly onToggle: () => void;
  readonly onOpenPile: (openPile: MailOpenPile | null) => void;
};

export const MailAway = ({
  board,
  isFolded,
  openPile,
  cursor,
  actions,
  onOpen,
  onToggle,
  onOpenPile,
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
            isOpen={openPile?.name === pile.name}
            shown={mailPileShownOf({ pile, openPile })}
            cursor={cursor}
            onToggle={() =>
              onOpenPile(openPile?.name === pile.name ? null : { name: pile.name, isWhole: false })
            }
            onShowAll={() => onOpenPile({ name: pile.name, isWhole: true })}
            onHide={() => void actions.hide({ kind: 'pile', value: pile.name })}
            onOpen={onOpen}
          />
        ))}
      </ul>
    )}
    <MailHiddenRows piles={board.hiddenPiles} senders={board.hiddenSenders} actions={actions} />
  </section>
);
