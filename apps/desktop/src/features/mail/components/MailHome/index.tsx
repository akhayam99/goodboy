import type { MailZone, MailPileName } from '../../view/mailViewTypes';
import type { MailActions } from '../../hooks/useMailActions';
import type { MailBoard } from '../../view/mailEntryTypes';
import type { MailOpen } from '../mailOpenTypes';
import { MailAway } from './MailAway';
import { MailForYou } from './MailForYou';
import { MailKnow } from './MailKnow';

type Props = {
  readonly board: MailBoard;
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
  folded,
  openPile,
  cursor,
  actions,
  onOpen,
  onToggleZone,
  onTogglePile,
}: Props) => (
  <div className="flex min-w-0 flex-col gap-section">
    <MailForYou
      entries={board.you}
      warnings={board.warnings}
      cursor={cursor}
      actions={actions}
      onOpen={onOpen}
    />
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
