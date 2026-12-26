import { useMemo } from 'react';
import { useShallow } from 'zustand/react/shallow';
import type { ChatId, Session, SessionId, SessionStage } from '@goodboy/types';
import type { Tone } from '@goodboy/ui';
import { knownStageOf } from '../../../session/session-stage';
import { stageUrgencyOf } from '../../stageUrgencyOf';
import { sessionTitle } from '../../../../shared/utils/sessionTitle';
import { useAppStore, useSessionStageInfos } from '../../../../store';

type ChatSessionEntry = {
  readonly sessionId: SessionId;
  readonly title: string;
  readonly stage: SessionStage;
  readonly stageLabel: string;
};

export type ChatSessionMarker = {
  readonly count: number;
  readonly tone: Tone;
  readonly isPulsing: boolean;
  readonly entries: ReadonlyArray<ChatSessionEntry>;
};

type Params = {
  readonly chatId: ChatId;
};

const NO_SESSIONS: ReadonlyArray<Session> = [];

export const useChatSessionMarker = ({ chatId }: Params): ChatSessionMarker | null => {
  const links = useAppStore((state) => state.chatLinks[chatId]);
  const sessions = useAppStore(
    useShallow((state) => {
      if (links === undefined || links.length === 0) {
        return NO_SESSIONS;
      }
      const ids = new Set<string>(links.map((link) => link.sessionId));
      return state.sessions.filter(
        (session) => ids.has(session.id) && session.deletedAt === undefined,
      );
    }),
  );
  const infos = useSessionStageInfos(sessions);
  return useMemo(() => {
    if (sessions.length === 0) {
      return null;
    }
    const entries = [...sessions]
      .sort((a, b) => stageUrgencyOf({ info: infos[a.id] }) - stageUrgencyOf({ info: infos[b.id] }))
      .map<ChatSessionEntry>((session) => ({
        sessionId: session.id,
        title: sessionTitle({ session }),
        stage: infos[session.id]?.stage ?? 'building',
        stageLabel: knownStageOf({ info: infos[session.id] }).label,
      }));
    const lead = entries[0];
    if (lead === undefined) {
      return null;
    }
    return {
      count: entries.length,
      tone: knownStageOf({ info: infos[lead.sessionId] }).tone,
      isPulsing: lead.stage === 'running',
      entries,
    };
  }, [infos, sessions]);
};
