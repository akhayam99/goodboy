import { formatError } from '@goodboy/ui';
import { useAppStore } from '../../../store';
import { teamThreadKeyOf } from '../../../store/slices/team/teamThreadKeyOf';
import { isTurnTold } from './isTurnTold';
import { newThreadTurn } from './newThreadTurn';
import { threadAnswerOf } from './threadAnswerOf';
import type { TeamChatTurn, TeamThreadText } from './teamChatTypes';

type Params = TeamThreadText & {
  readonly question: string;
};

type ChangeParams = { readonly change: Partial<TeamChatTurn> };

export const askAboutThread = async ({ question, ...text }: Params): Promise<void> => {
  const { workspaceId, thread } = text;
  const chat = { workspaceId, ...thread };
  const key = teamThreadKeyOf(chat);
  const { teamChats, beginTeamTurn, settleTeamTurn } = useAppStore.getState();
  const asked = question.trim();
  const turns = (teamChats[key] ?? []).filter((turn) => isTurnTold({ turn }));
  const turn = newThreadTurn({ id: crypto.randomUUID(), question: asked });
  if (asked === '' || !beginTeamTurn({ ...chat, turn })) {
    return;
  }
  const isGone = (): boolean =>
    !(useAppStore.getState().teamChats[key] ?? []).some(({ id }) => id === turn.id);
  let shown = turn;
  const put = ({ change }: ChangeParams): void => {
    if (isGone()) {
      return;
    }
    shown = { ...shown, ...change };
    settleTeamTurn({ ...chat, turn: shown });
  };
  try {
    const said = await threadAnswerOf({ ...text, turns, question: asked, onProgress: put, isGone });
    if (!said.isOk) {
      put({ change: { ...said.kept, status: 'failed', runId: null, error: said.message } });
      return;
    }
    const { answer, check, sources, readers, spend, isAtLimit, hasMeeting } = said;
    put({
      change: {
        status: 'done',
        runId: null,
        answer,
        check,
        sources,
        readers,
        spend,
        isAtLimit,
        hasMeeting,
      },
    });
  } catch (error) {
    put({ change: { status: 'failed', runId: null, error: formatError(error) } });
  }
};
