import { isThreadBusy } from '../bug/isThreadBusy';
import type { TeamChatTurn } from '../work/teamChatTypes';
import { settledAnswersOf } from './settledAnswersOf';

export type TeamAnswerMark =
  'running' | 'ready' | 'failed' | 'look-running' | 'look-waiting' | 'look-ready' | 'look-failed';

type Params = {
  readonly turns: ReadonlyArray<Pick<TeamChatTurn, 'id' | 'status' | 'check' | 'look'>>;
  readonly seen: ReadonlyArray<string>;
};

export const teamAnswerMarkOf = ({ turns, seen }: Params): TeamAnswerMark | null => {
  if (turns.some(({ status, look }) => status === 'running' && look !== null)) {
    return 'look-running';
  }
  if (isThreadBusy({ turns })) {
    return 'running';
  }
  const newest = settledAnswersOf({ turns })
    .filter((answer) => !seen.includes(answer))
    .at(-1);
  if (newest === undefined) {
    return null;
  }
  if (newest.endsWith(':offered')) {
    return 'look-waiting';
  }
  const isLook = turns.some(
    ({ id, status, look }) => look !== null && newest === `${id}:${status}`,
  );
  const end = newest.endsWith(':failed') ? 'failed' : 'ready';
  return isLook ? `look-${end}` : end;
};
