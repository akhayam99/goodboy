import type { MailActions } from '../../hooks/useMailActions';
import type { MailFolds } from '../../hooks/useMailFolds';
import type { MailBoard } from '../../view/mailEntryTypes';
import { mailPileShownOf } from '../../view/mailPileShownOf';
import { ZoneHead } from '../../../../shared/components/ZoneHead';
import type { MailOpen } from '../mailOpenTypes';
import { MailHiddenRows } from './MailHiddenRows';
import { MailPileRow } from './MailPileRow';

type Props = {
  readonly board: MailBoard;
  readonly folds: MailFolds;
  readonly cursor: string | null;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailAway = ({ board, folds, cursor, actions, onOpen }: Props) => {
  const { openPiles } = folds;
  const isFolded = folds.folded.includes('away');
  return (
    <section aria-label="Put away" className="flex min-w-0 flex-col gap-tight">
      <ZoneHead
        title="Put away"
        count={board.awayCount}
        isFolded={isFolded}
        onToggle={() => folds.toggleZone({ zone: 'away' })}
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
              isOpen={openPiles.some(({ name }) => name === pile.name)}
              shown={mailPileShownOf({ pile, openPiles })}
              cursor={cursor}
              onToggle={() => folds.togglePile({ name: pile.name })}
              onShowAll={() => folds.showPile({ name: pile.name })}
              onHide={() => void actions.hide({ kind: 'pile', value: pile.name })}
              onOpen={onOpen}
            />
          ))}
        </ul>
      )}
      <MailHiddenRows piles={board.hiddenPiles} senders={board.hiddenSenders} actions={actions} />
    </section>
  );
};
