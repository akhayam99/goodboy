import type {
  DockAskedParams,
  DockReader,
  DockTurnParams,
} from '../../../../shared/dock/dockTypes';
import { useAppStore } from '../../../../store';
import { NO_TEAM_ASIDE } from '../../../../store/slices/team/NO_TEAM_ASIDE';
import { teamThreadKeyOf } from '../../../../store/slices/team/teamThreadKeyOf';
import { mailReaderOf } from '../../../mail/work/mailReaderOf';
import { stopThreadLook } from '../../bug/stopThreadLook';
import { checkThreadInCode } from '../../work/checkThreadInCode';
import { pressThreadQuestion } from '../../work/pressThreadQuestion';
import { stopThreadCodeCheck } from '../../work/stopThreadCodeCheck';
import { stopThreadQuestion } from '../../work/stopThreadQuestion';
import type { TeamChatTurn, TeamThreadText } from '../../work/teamChatTypes';

type Params = TeamThreadText & {
  readonly isWholeRead: boolean;
};

export type ThreadQuestions = {
  readonly reader: DockReader | null;
  readonly turns: ReadonlyArray<TeamChatTurn>;
  readonly question: string;
  readonly canAsk: boolean;
  readonly write: (params: DockAskedParams) => void;
  readonly ask: (params: DockAskedParams) => void;
  readonly stop: () => void;
  readonly clear: () => void;
  readonly checkCode: (params: DockTurnParams) => void;
  readonly stopCheck: (params: DockTurnParams) => void;
};

const NO_TURNS: ReadonlyArray<TeamChatTurn> = [];

export const useThreadQuestions = ({
  workspaceId,
  thread: { channelId, threadTs },
  messages,
  words,
  isWholeRead,
}: Params): ThreadQuestions => {
  const place = { workspaceId, channelId, threadTs };
  const key = teamThreadKeyOf(place);
  const turns = useAppStore((state) => state.teamChats[key] ?? NO_TURNS);
  const question = useAppStore((state) => (state.teamAsides[key] ?? NO_TEAM_ASIDE).question);
  const putTeamAside = useAppStore((state) => state.putTeamAside);
  const canAsk = isWholeRead && !turns.some(({ status }) => status === 'running');

  const questionNow = (): string =>
    (useAppStore.getState().teamAsides[key] ?? NO_TEAM_ASIDE).question;

  return {
    reader: mailReaderOf({ workspaceId }),
    turns,
    question,
    canAsk,
    write: ({ asked }) => putTeamAside({ ...place, question: asked }),
    ask: ({ asked }) => {
      pressThreadQuestion({
        workspaceId,
        thread: { channelId, threadTs },
        messages,
        words,
        asked,
        isWholeRead,
      });
    },
    stop: () => {
      void stopThreadQuestion(place).then((stopped) => {
        if (stopped !== null && questionNow() === '') {
          putTeamAside({ ...place, question: stopped });
        }
      });
    },
    clear: () => {
      turns.forEach(({ id }) => void stopThreadLook({ ...place, turnId: id }));
      void stopThreadQuestion(place);
      turns.forEach(({ id }) => void stopThreadCodeCheck({ ...place, turnId: id }));
      useAppStore.getState().clearTeamChat(place);
    },
    checkCode: ({ turnId }) => void checkThreadInCode({ ...place, turnId }),
    stopCheck: ({ turnId }) => void stopThreadCodeCheck({ ...place, turnId }),
  };
};
