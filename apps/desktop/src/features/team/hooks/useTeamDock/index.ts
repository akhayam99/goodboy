import { useEffect, useMemo, useRef, useState } from 'react';
import type { DockAskState, DockChatState, DockTurnState } from '../../../../shared/dock/dockTypes';
import { useAppStore } from '../../../../store';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import { askAboutThread } from '../../work/askAboutThread';
import { checkThreadInCode } from '../../work/checkThreadInCode';
import { stopThreadCodeCheck } from '../../work/stopThreadCodeCheck';
import { stopThreadQuestion } from '../../work/stopThreadQuestion';
import type { TeamChatTurn, TeamThreadText } from '../../work/teamChatTypes';

type TeamDockState = DockAskState &
  DockChatState & {
    readonly foldChat: () => void;
  };

type TurnParams = { readonly turn: TeamChatTurn };

const NO_TURNS: ReadonlyArray<TeamChatTurn> = [];

const shownTurnOf = ({ turn }: TurnParams): DockTurnState =>
  turn.readBy === null || turn.cover === null
    ? turn
    : { ...turn, readBy: { label: `${turn.readBy.label}, from ${turn.cover}` } };

export const useTeamDock = ({
  workspaceId,
  thread,
  messages,
  words,
}: TeamThreadText): TeamDockState => {
  const chat = { workspaceId, ...thread };
  const key = teamThreadKeyOf(chat);
  const held = useAppStore((state) => state.teamChats[key] ?? NO_TURNS);
  const turns = useMemo(() => held.map((turn) => shownTurnOf({ turn })), [held]);
  const isAnswering = held.some(({ status }) => status === 'running');
  const [question, setQuestion] = useState('');
  const [isChatOpen, setIsChatOpen] = useState(isAnswering);
  const isMounted = useRef(true);

  useEffect(() => {
    isMounted.current = true;
    return () => {
      isMounted.current = false;
    };
  }, []);

  return {
    reader: mailReaderOf({ workspaceId }),
    question,
    isAnswering,
    turns,
    isChatOpen,
    setQuestion: ({ asked }) => setQuestion(asked),
    toggleChat: () => setIsChatOpen((isOpen) => !isOpen),
    foldChat: () => setIsChatOpen(false),
    ask: async ({ asked }) => {
      if (asked.trim() === '' || isAnswering) {
        return;
      }
      setQuestion((current) => (current === asked ? '' : current));
      setIsChatOpen(true);
      await askAboutThread({ workspaceId, thread, messages, words, question: asked });
    },
    stopAnswer: async () => {
      const stopped = await stopThreadQuestion(chat);
      if (stopped !== null && isMounted.current) {
        setQuestion((current) => (current === '' ? stopped : current));
      }
    },
    clearChat: () => {
      void stopThreadQuestion(chat);
      held.forEach(({ id }) => void stopThreadCodeCheck({ ...chat, turnId: id }));
      useAppStore.getState().clearTeamChat(chat);
    },
    checkCode: ({ turnId }) => void checkThreadInCode({ ...chat, turnId }),
    stopCheck: ({ turnId }) => void stopThreadCodeCheck({ ...chat, turnId }),
  };
};
