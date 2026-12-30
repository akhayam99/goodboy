import type { TeamChatTurn } from '../work/teamChatTypes';

type Params = {
  readonly turns: ReadonlyArray<Pick<TeamChatTurn, 'id' | 'status' | 'check'>>;
};

export const settledAnswersOf = ({ turns }: Params): ReadonlyArray<string> =>
  turns.flatMap(({ id, status, check }) => [
    ...(status === 'running' ? [] : [`${id}:${status}`]),
    ...(check?.status === 'done' || check?.status === 'failed'
      ? [`${id}:check:${check.status}`]
      : []),
  ]);
