import { useMemo } from 'react';
import type { ChatId, ChatSessionLink, Session } from '@goodboy/types';
import { useAppStore, useSessionStageInfos } from '../../../../store';
import { stageUrgencyOf } from '../../stageUrgencyOf';
import { chatSessionEntries, type ChatSessionEntry } from '../../chatSessionEntries';

type Params = {
  readonly chatId: ChatId | null;
};

export type ChatSessions = {
  readonly entries: ReadonlyArray<ChatSessionEntry>;
  readonly lead: ChatSessionEntry | null;
};

const NO_LINKS: ReadonlyArray<ChatSessionLink> = [];
const NO_SESSIONS: ReadonlyArray<Session> = [];

export const useChatSessions = ({ chatId }: Params): ChatSessions => {
  const links = useAppStore((state) =>
    chatId === null ? NO_LINKS : (state.chatLinks[chatId] ?? NO_LINKS),
  );
  const sessions = useAppStore((state) => (links.length === 0 ? NO_SESSIONS : state.sessions));
  const linked = useMemo(() => {
    const ids = new Set<string>(links.map((link) => link.sessionId));
    return sessions.filter((session) => ids.has(session.id));
  }, [links, sessions]);
  const infos = useSessionStageInfos(linked);
  return useMemo(() => {
    const entries = chatSessionEntries({ links, sessions: linked, infos });
    const [lead = null] = [...entries].sort(
      (a, b) => stageUrgencyOf({ info: a.info }) - stageUrgencyOf({ info: b.info }),
    );
    return { entries, lead };
  }, [links, linked, infos]);
};
