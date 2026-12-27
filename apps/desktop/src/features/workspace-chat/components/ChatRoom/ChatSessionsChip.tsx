import { Layers } from '@goodboy/ui/icons';
import { AnchoredPopover, cn, ICON_SIZE, StatusDot, useDropdown, FOCUS_RING } from '@goodboy/ui';
import type { SessionId } from '@goodboy/types';

import { pluralize } from '../../../../shared/utils/pluralize';
import { knownStageOf } from '../../../session/session-stage';
import type { ChatSessionEntry } from '../../chatSessionEntries';
import { ChatSessionRow } from './ChatSessionRow';

type Props = {
  readonly entries: ReadonlyArray<ChatSessionEntry>;
  readonly lead: ChatSessionEntry;
  readonly onOpen: (sessionId: SessionId) => void;
};

const CHAT_SESSIONS_LABEL = 'Linked sessions';

export const ChatSessionsChip = ({ entries, lead, onOpen }: Props) => {
  const dropdown = useDropdown({
    align: 'start',
    width: 'w-96 max-w-[calc(100vw-2rem)]',
    expectedWidth: 384,
    expectedHeight: 180,
  });
  const label = pluralize(entries.length, 'session');

  return (
    <AnchoredPopover
      dropdown={dropdown}
      role="dialog"
      ariaLabel={CHAT_SESSIONS_LABEL}
      className="gap-0.5 p-2"
      trigger={
        <button
          type="button"
          onClick={dropdown.toggle}
          aria-haspopup="dialog"
          aria-expanded={dropdown.open}
          aria-label={`${label}: ${CHAT_SESSIONS_LABEL}`}
          className={cn(
            'flex h-6 shrink-0 items-center gap-1 whitespace-nowrap rounded-full px-2 text-chip text-muted-foreground motion-safe:transition-colors hover:bg-hover hover:text-foreground',
            FOCUS_RING,
            dropdown.open && 'bg-hover text-foreground',
          )}
        >
          <Layers
            size={ICON_SIZE.row}
            aria-hidden
            className="text-faint-foreground @max-xl/chat:hidden"
          />
          {label}
          <StatusDot
            tone={knownStageOf({ info: lead.info }).tone}
            size="sm"
            pulsing={lead.info?.stage === 'running'}
          />
        </button>
      }
    >
      {entries.map((entry) => (
        <ChatSessionRow
          key={entry.link.id}
          entry={entry}
          onOpen={() => {
            dropdown.close();
            onOpen(entry.session.id);
          }}
        />
      ))}
    </AnchoredPopover>
  );
};
