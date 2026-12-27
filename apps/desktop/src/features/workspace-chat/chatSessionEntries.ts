import type { ChatSessionLink, Session, SessionStageInfo } from '@goodboy/types';

export type ChatSessionEntry = {
  readonly link: ChatSessionLink;
  readonly session: Session;
  readonly info: SessionStageInfo | undefined;
};

type Params = {
  readonly links: ReadonlyArray<ChatSessionLink>;
  readonly sessions: ReadonlyArray<Session>;
  readonly infos: Readonly<Record<string, SessionStageInfo>>;
};

export const chatSessionEntries = ({
  links,
  sessions,
  infos,
}: Params): ReadonlyArray<ChatSessionEntry> => {
  const byId = new Map(sessions.map((session) => [session.id, session]));
  return links.flatMap((link): ReadonlyArray<ChatSessionEntry> => {
    const session = byId.get(link.sessionId);
    if (session === undefined || session.deletedAt !== undefined) {
      return [];
    }
    return [{ link, session, info: infos[session.id] }];
  });
};
