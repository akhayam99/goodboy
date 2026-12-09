import { memo } from 'react';
import { ArchiveRestore } from '@goodboy/ui/icons';
import { ICON_SIZE, IconButton, InteractiveRow, cn } from '@goodboy/ui';
import type { ChatId } from '@goodboy/types';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { ChatDeleteConfirm } from './ChatDeleteConfirm';

type Props = {
  readonly chatId: ChatId;
  readonly title: string;
  readonly snippet: string;
  readonly age: string;
  readonly isSelected: boolean;
  readonly onSelect: (chatId: ChatId) => void;
  readonly onRestore: (chatId: ChatId) => void;
  readonly onDelete: (chatId: ChatId) => Promise<void>;
};

const ChatArchivedRowView = ({
  chatId,
  title,
  snippet,
  age,
  isSelected,
  onSelect,
  onRestore,
  onDelete,
}: Props) => {
  return (
    <li data-chat-row={chatId} data-archived="true">
      <InteractiveRow
        label={title}
        isSelected={isSelected}
        onOpen={() => onSelect(chatId)}
        frameClassName="group"
        className="flex min-w-0 flex-col gap-0.5 py-2 pl-4 pr-2"
      >
        <span className="flex min-w-0 items-center gap-tight pr-14">
          <span
            className={cn(
              'min-w-0 flex-1 truncate text-meta',
              isSelected ? 'text-foreground' : 'text-muted-foreground',
            )}
          >
            {title}
          </span>
          <span className="shrink-0 text-meta text-faint-foreground">{age}</span>
        </span>
        <span className="truncate text-meta text-faint-foreground">{snippet}</span>
        <span className="absolute right-0 top-0 flex items-center">
          <IconButton
            icon={ArchiveRestore}
            label={`Restore ${title}`}
            tooltip="Restore"
            variant="ghost"
            iconSize={ICON_SIZE.row}
            onClick={() => onRestore(chatId)}
          />
          <ChatDeleteConfirm
            title={title}
            canArchive={false}
            onDelete={() => onDelete(chatId)}
            onArchive={() => undefined}
            trigger={({ arm }) => (
              <IconButton
                icon={CONCEPT_ICONS.delete}
                label={`Delete ${title}`}
                tooltip="Delete"
                variant="ghost"
                iconSize={ICON_SIZE.row}
                aria-haspopup="dialog"
                onClick={arm}
              />
            )}
          />
        </span>
      </InteractiveRow>
    </li>
  );
};

export const ChatArchivedRow = memo(ChatArchivedRowView);
