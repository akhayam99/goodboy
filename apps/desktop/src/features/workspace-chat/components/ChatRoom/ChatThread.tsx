import { Fragment, useEffect, useLayoutEffect, useMemo, useRef } from 'react';
import { PageColumn, ScrollFade, appScrollTo } from '@goodboy/ui';
import type { ChatMessage, ChatMessageId, SessionId } from '@goodboy/types';
import type { ChatSessionEntry } from '../../chatSessionEntries';
import { ChatAssistantMessage } from './ChatAssistantMessage';
import { ChatHandoffNote } from './ChatHandoffNote';
import { ChatDraftNote } from './ChatDraftNote';
import type { ChatDraft } from '../../hooks/useChatDrafts';
import { ChatUserMessage } from './ChatUserMessage';

type Props = {
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly workspaceName: string;
  readonly onStartWork?: (messageId: ChatMessageId) => void;
  readonly sessions: ReadonlyArray<ChatSessionEntry>;
  readonly onOpenSession: (sessionId: SessionId) => void;
  readonly drafts?: ReadonlyArray<ChatDraft>;
};

const STICK_PX = 48;

const NO_DRAFTS: ReadonlyArray<ChatDraft> = [];

type NotesParams = {
  readonly messages: ReadonlyArray<ChatMessage>;
  readonly sessions: ReadonlyArray<ChatSessionEntry>;
};

const notesByMessage = ({ messages, sessions }: NotesParams) => {
  const known = new Set<string>(messages.map((message) => message.id));
  const after = new Map<string, ChatSessionEntry[]>();
  const trailing: ChatSessionEntry[] = [];
  for (const entry of sessions) {
    const messageId = entry.link.messageId;
    if (messageId === null || !known.has(messageId)) {
      trailing.push(entry);
      continue;
    }
    after.set(messageId, [...(after.get(messageId) ?? []), entry]);
  }
  return { after, trailing };
};

export const ChatThread = ({
  messages,
  workspaceName,
  onStartWork,
  sessions,
  onOpenSession,
  drafts = NO_DRAFTS,
}: Props) => {
  const notes = useMemo(() => notesByMessage({ messages, sessions }), [messages, sessions]);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const isPinnedRef = useRef(true);

  useLayoutEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null || !isPinnedRef.current) {
      return;
    }
    appScrollTo({ viewport, top: viewport.scrollHeight });
  }, [messages, sessions, drafts]);

  useEffect(() => {
    const viewport = viewportRef.current;
    if (viewport === null || typeof ResizeObserver === 'undefined') {
      return undefined;
    }
    const observer = new ResizeObserver(() => {
      if (isPinnedRef.current) {
        appScrollTo({ viewport, top: viewport.scrollHeight });
      }
    });
    observer.observe(viewport);
    return () => observer.disconnect();
  }, []);

  const onScroll = (): void => {
    const viewport = viewportRef.current;
    if (viewport === null) {
      return;
    }
    isPinnedRef.current =
      viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < STICK_PX;
  };

  return (
    <ScrollFade className="flex-1" viewportRef={viewportRef} onViewportScroll={onScroll}>
      <PageColumn width="measure">
        <ol
          aria-label="Messages"
          data-reading-region=""
          className="flex w-full flex-col gap-default pb-section pt-2 select-text"
        >
          {messages.map((message) => (
            <Fragment key={message.id}>
              <li className="flex flex-col">
                {message.role === 'user' ? (
                  <ChatUserMessage message={message} />
                ) : (
                  <ChatAssistantMessage
                    message={message}
                    workspaceName={workspaceName}
                    {...(onStartWork !== undefined && { onStartWork })}
                  />
                )}
              </li>
              {notes.after.get(message.id)?.map((entry) => (
                <li key={entry.link.id} className="flex flex-col">
                  <ChatHandoffNote entry={entry} onOpen={onOpenSession} />
                </li>
              ))}
            </Fragment>
          ))}
          {notes.trailing.map((entry) => (
            <li key={entry.link.id} className="flex flex-col">
              <ChatHandoffNote entry={entry} onOpen={onOpenSession} />
            </li>
          ))}
          {drafts.map((draft) => (
            <li key={`draft-${draft.session.id}`} className="flex flex-col">
              <ChatDraftNote draft={draft} onOpen={onOpenSession} />
            </li>
          ))}
        </ol>
      </PageColumn>
    </ScrollFade>
  );
};
