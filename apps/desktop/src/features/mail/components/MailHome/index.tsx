import { useRef } from 'react';
import type { MailZone, MailPileName } from '../../view/mailViewTypes';
import type { MailActions } from '../../hooks/useMailActions';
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
  readonly folded: ReadonlyArray<MailZone>;
  readonly openPile: MailPileName | null;
  readonly cursor: string | null;
  readonly actions: MailActions;
  readonly onOpen: MailOpen;
  readonly onToggleZone: (zone: MailZone) => void;
  readonly onTogglePile: (name: MailPileName) => void;
};

export const MailHome = ({
  board,
  isReadWhole,
  hasMail,
  folded,
  openPile,
  cursor,
  actions,
  onOpen,
  onToggleZone,
  onTogglePile,
}: Props) => {
  const contentRef = useRef<HTMLDivElement>(null);
  useMailSteady({ contentRef });
  return (
    <div ref={contentRef} className="flex min-w-0 flex-col gap-section">
      {isReadWhole || board.you.length > 0 || board.warnings.length > 0 ? (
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
          isFolded={folded.includes('know')}
          cursor={cursor}
          actions={actions}
          onOpen={onOpen}
          onToggle={() => onToggleZone('know')}
        />
      )}
      {board.piles.length === 0 &&
      board.hiddenPiles.length === 0 &&
      board.hiddenSenders.length === 0 ? null : (
        <MailAway
          board={board}
          isFolded={folded.includes('away')}
          openPile={openPile}
          cursor={cursor}
          actions={actions}
          onOpen={onOpen}
          onToggle={() => onToggleZone('away')}
          onTogglePile={onTogglePile}
        />
      )}
    </div>
  );
};
