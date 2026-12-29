import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import type { TeamChatTurn, TeamThreadText } from './teamChatTypes';
import { threadAnswerOf } from './threadAnswerOf';

type Params = TeamThreadText & {
  readonly question: string;
};

export const askAboutThread = async ({ question, ...text }: Params): Promise<void> => {
  const { workspaceId, thread } = text;
  const chat = { workspaceId, ...thread };
  const key = teamThreadKeyOf(chat);
  const { teamChats, beginTeamTurn, settleTeamTurn } = useAppStore.getState();
  const asked = question.trim();
  const turns = (teamChats[key] ?? []).filter(({ status }) => status === 'done');
  const turn: TeamChatTurn = {
    id: crypto.randomUUID(),
    question: asked,
    status: 'running',
    runId: null,
    answer: null,
    readBy: null,
    cover: null,
    error: null,
    check: null,
  };
  if (asked === '' || !beginTeamTurn({ ...chat, turn })) {
    return;
  }
  const isGone = (): boolean =>
    !(useAppStore.getState().teamChats[key] ?? []).some(({ id }) => id === turn.id);
  try {
    const said = await threadAnswerOf({
      ...text,
      turns,
      question: asked,
      shouldStop: isGone,
      onRun: ({ runId }) => {
        settleTeamTurn({ ...chat, turn: { ...turn, runId } });
      },
    });
    settleTeamTurn({
      ...chat,
      turn: said.isOk
        ? {
            ...turn,
            status: 'done',
            answer: said.answer,
            readBy: said.readBy,
            cover: said.cover,
            check: said.check,
          }
        : { ...turn, status: 'failed', error: said.message },
    });
  } catch (error) {
    settleTeamTurn({ ...chat, turn: { ...turn, status: 'failed', error: formatError(error) } });
  }
};
