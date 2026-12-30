import type { TeamChatTurn } from '../work/teamChatTypes';
import { settledAnswersOf } from './settledAnswersOf';

export type TeamAnswerMark = 'running' | 'ready' | 'failed';

type Params = {
  readonly turns: ReadonlyArray<Pick<TeamChatTurn, 'id' | 'status' | 'check'>>;
  readonly seen: ReadonlyArray<string>;
};

export const teamAnswerMarkOf = ({ turns, seen }: Params): TeamAnswerMark | null => {
  if (turns.some(({ status, check }) => status === 'running' || check?.status === 'running')) {
    return 'running';
  }
  const newest = settledAnswersOf({ turns })
    .filter((answer) => !seen.includes(answer))
    .at(-1);
  if (newest === undefined) {
    return null;
  }
  return newest.endsWith(':failed') ? 'failed' : 'ready';
};
