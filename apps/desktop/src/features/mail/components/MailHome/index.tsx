import { EmptyLine } from '@goodboy/ui';
import { useRef } from 'react';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailFolds } from '../../hooks/useMailFolds';
import { hasMailOnBoard } from '../../view/hasMailOnBoard';
import type { MailBoard } from '../../view/mailEntryTypes';
import type { MailOpen } from '../mailOpenTypes';
import { useMailSteady } from '../../hooks/useMailSteady';
import { MailAway } from './MailAway';
import { MailForYou } from './MailForYou';
import { MailKnow } from './MailKnow';

type Props = {
  readonly board: MailBoard;
  readonly isReadWhole: boolean;
  readonly hasMail: boolean;
  readonly isSearching: boolean;
  readonly folds: MailFolds;
  readonly cursor: string | null;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
};

export const MailHome = ({
  board,
  isReadWhole,
  hasMail,
  isSearching,
  folds,
  cursor,
  actions,
  onOpen,
}: Props) => {
  const contentRef = useRef<HTMLDivElement>(null);
  useMailSteady({ contentRef });
  if (isSearching && !hasMailOnBoard({ board })) {
    return <EmptyLine>No mail matches</EmptyLine>;
  }
  return (
    <div ref={contentRef} className="flex min-w-0 flex-col gap-section">
      {(isReadWhole && !isSearching) || board.you.length > 0 || board.warnings.length > 0 ? (
        <MailForYou
          entries={board.you}
          warnings={board.warnings}
          isReadWhole={isReadWhole}
          hasMail={hasMail}
          cursor={cursor}
          actions={actions}
          onOpen={onOpen}
        />
      ) : null}
      {board.know.length === 0 ? null : (
        <MailKnow
          entries={board.know}
          isFolded={folds.folded.includes('know')}
          cursor={cursor}
          actions={actions}
          onOpen={onOpen}
          onToggle={() => folds.toggleZone({ zone: 'know' })}
        />
      )}
      {board.piles.length === 0 &&
      board.hiddenPiles.length === 0 &&
      board.hiddenSenders.length === 0 ? null : (
        <MailAway board={board} folds={folds} cursor={cursor} actions={actions} onOpen={onOpen} />
      )}
    </div>
  );
};
