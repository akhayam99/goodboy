import { memo, useMemo, type KeyboardEvent, type MouseEvent } from 'react';
import { InteractiveRow, SelectionCheckbox, cn } from '@goodboy/ui';
import type { ChatId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { sessionPlace } from '../../../../store/slices/navigation/place';
import { chatSelectionTarget } from '../../../actions/chatSelectionTarget';
import { chatObjectKey } from '../../../actions/kinds/chat';
import type { ObjectTarget } from '../../../actions/types';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useInlineRename } from '../../../../shared/hooks/useInlineRename';
import { useRenameRequest } from '../../../../shared/hooks/useRenameRequest';
import { StateNode } from '../../../../shared/components/StateNode';
import { TitleField } from '../../../../shared/components/TitleField';
import { chatNodeOf } from '../../chatNodeOf';
import { CHAT_TITLE_MAX_LENGTH } from '../../chatTitleLimit';
import { useChatSessionMarker } from '../../hooks/useChatSessionMarker';
import { ageTokenOf } from './ageToken';
import { ChatSessionMark } from './ChatSessionMark';

export type ChatRowSelection = {
  readonly getSelectedIds: () => ReadonlyArray<ChatId>;
  readonly getTarget: () => ObjectTarget | null;
  readonly clear: () => void;
  readonly onToggle: (chatId: ChatId, event: { readonly shiftKey: boolean }) => void;
  readonly onModifierClick: (chatId: ChatId, event: ModifierEvent) => void;
};

type ModifierEvent = {
  readonly shiftKey: boolean;
  readonly metaKey: boolean;
  readonly ctrlKey: boolean;
  readonly altKey: boolean;
};

type Props = {
  readonly chatId: ChatId;
  readonly title: string;
  readonly snippet: string;
  readonly time: string;
  readonly isIdle: boolean;
  readonly isPinned: boolean;
  readonly isSelected: boolean;
  readonly isChecked: boolean;
  readonly selection: ChatRowSelection;
  readonly onSelect: (chatId: ChatId) => void;
  readonly onPin: (params: PinParams) => void;
  readonly onArchive: (chatId: ChatId) => void;
  readonly onDelete: (chatId: ChatId) => Promise<void>;
};

type PinParams = {
  readonly chatId: ChatId;
  readonly isPinned: boolean;
};

const hasModifier = (event: ModifierEvent): boolean =>
  event.shiftKey || event.metaKey || event.ctrlKey || event.altKey;

const SELECT_TARGET = '[data-select-id]';

type TargetParams = {
  readonly target: EventTarget;
};

type KeyParams = {
  readonly event: KeyboardEvent<HTMLLIElement>;
};

const isOpenerTarget = ({ target }: TargetParams): boolean =>
  target instanceof Element && target.closest(SELECT_TARGET) !== null;

const isSpaceOnOpener = ({ event }: KeyParams): boolean =>
  event.key === ' ' &&
  !event.metaKey &&
  !event.ctrlKey &&
  !event.altKey &&
  isOpenerTarget({ target: event.target });

const ChatListRowView = ({
  chatId,
  title,
  snippet,
  time,
  isIdle,
  isPinned,
  isSelected,
  isChecked,
  selection,
  onSelect,
  onPin,
  onArchive,
  onDelete,
}: Props) => {
  const isStreaming = useAppStore((state) => state.chatStreams[chatId] !== undefined);
  const isUnread = useAppStore((state) => state.unreadChatIds.includes(chatId));
  const renameChat = useAppStore((state) => state.renameChat);
  const markChatUnread = useAppStore((state) => state.markChatUnread);
  const markChatRead = useAppStore((state) => state.markChatRead);
  const navigate = useAppStore((state) => state.navigate);
  const marker = useChatSessionMarker({ chatId });
  const node = chatNodeOf({ isStreaming, isUnread });
  const anchorKey = `chat-row:${chatId}`;
  const rename = useInlineRename({
    value: title,
    maxLength: CHAT_TITLE_MAX_LENGTH,
    onCommit: (next) => renameChat({ chatId, title: next }),
  });

  useRenameRequest({
    objectKey: chatObjectKey({ chatId }),
    anchorKeys: [anchorKey],
    onRename: rename.start,
  });

  const target = useMemo<ObjectTarget>(
    () => ({
      kind: 'chat',
      facts: {
        chatId,
        title,
        isPinned,
        isUnread,
        isArchived: false,
        onToggleUnread: () => (isUnread ? markChatRead({ chatId }) : markChatUnread({ chatId })),
        onTogglePin: () => onPin({ chatId, isPinned: !isPinned }),
        onArchive: () => onArchive(chatId),
        onRestore: () => undefined,
        onDelete: () => onDelete(chatId),
      },
    }),
    [chatId, title, isPinned, isUnread, markChatRead, markChatUnread, onPin, onArchive, onDelete],
  );
  const menu = useObjectMenuTrigger({
    target,
    anchorKey,
    onBeforeOpen: () =>
      chatSelectionTarget({
        chatId,
        selectedIds: selection.getSelectedIds(),
        clearSelection: selection.clear,
        single: target,
        several: selection.getTarget(),
      }),
  });

  const captureModifierClick = (event: MouseEvent<HTMLLIElement>): void => {
    if (!isOpenerTarget({ target: event.target }) || !hasModifier(event)) {
      return;
    }
    event.preventDefault();
    event.stopPropagation();
    selection.onModifierClick(chatId, event);
  };

  const toggleWithSpace = (event: KeyboardEvent<HTMLLIElement>): void => {
    if (!isSpaceOnOpener({ event })) {
      return;
    }
    event.preventDefault();
    selection.onToggle(chatId, event);
  };

  return (
    <li
      data-chat-row={chatId}
      data-idle={isIdle ? 'true' : undefined}
      data-checked={isChecked ? 'true' : undefined}
      onClickCapture={captureModifierClick}
      onKeyDown={toggleWithSpace}
      onKeyUp={(event) => {
        if (isSpaceOnOpener({ event })) {
          event.preventDefault();
        }
      }}
    >
      <InteractiveRow
        label={title}
        isSelected={isSelected}
        onOpen={() => onSelect(chatId)}
        frameClassName={cn('group group/select-row', isChecked && 'bg-selected')}
        className="flex min-w-0 items-start gap-tight py-2 pl-2 pr-2"
        dataAttributes={{ 'data-select-id': chatId }}
        menu={menu}
      >
        <span className="flex h-6 w-5 shrink-0 items-center justify-center">
          <span className="relative flex size-5 items-center justify-center">
            <StateNode
              node={node}
              isOnSelectedRow={isSelected || isChecked}
              isNamed
              isCheckboxSlot
              isUnreadDot
            />
            <SelectionCheckbox
              checked={isChecked}
              label={`Select ${title}`}
              onToggle={(event) => selection.onToggle(chatId, event)}
              className="absolute inset-0"
            />
          </span>
        </span>
        {rename.editing ? (
          <span className="pointer-events-auto flex min-w-0 flex-1">
            <TitleField
              density="row"
              ariaLabel="Rename chat"
              draft={rename.draft}
              maxLength={CHAT_TITLE_MAX_LENGTH}
              used={rename.draft.length}
              limit={CHAT_TITLE_MAX_LENGTH}
              error={rename.error}
              canRetry={rename.canRetry}
              isPending={rename.isPending}
              onRetry={() => void rename.commit()}
              onDraftChange={rename.setDraft}
              onKeyDown={rename.onKeyDown}
              onBlur={rename.onBlur}
            />
          </span>
        ) : (
          <span className="flex min-w-0 flex-1 flex-col gap-0.5">
            <span className="flex min-h-6 min-w-0 items-center gap-1">
              <span
                className={cn(
                  'min-w-0 flex-1 truncate text-meta',
                  isIdle && !isSelected ? 'text-faint-foreground' : 'text-foreground',
                )}
              >
                {title}
              </span>
              <span className="flex h-6 shrink-0 items-center gap-1">
                <span className="whitespace-nowrap text-meta tabular-nums text-faint-foreground">
                  {ageTokenOf({ time })}
                </span>
              </span>
            </span>
            <span
              className={cn(
                'flex min-w-0 items-center gap-1 text-meta',
                isIdle ? 'text-disabled-foreground' : 'text-faint-foreground',
              )}
            >
              <span className="min-w-0 flex-1 truncate">{snippet}</span>
              {marker === null ? null : (
                <ChatSessionMark
                  marker={marker}
                  onOpen={(sessionId) => navigate({ to: sessionPlace({ sessionId }) })}
                />
              )}
            </span>
          </span>
        )}
      </InteractiveRow>
    </li>
  );
};

export const ChatListRow = memo(ChatListRowView);
