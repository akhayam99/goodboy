import type { TeamChatTurn } from '../work/teamChatTypes';

type Params = {
  readonly turns: ReadonlyArray<Pick<TeamChatTurn, 'id' | 'status' | 'check' | 'look'>>;
};

const OFFERED = 'offered';

export const settledAnswersOf = ({ turns }: Params): ReadonlyArray<string> =>
  turns.flatMap(({ id, status, check, look }) => [
    ...(status === 'running' ? [] : [`${id}:${look?.stage === 'offered' ? OFFERED : status}`]),
    ...(check?.status === 'done' || check?.status === 'failed'
      ? [`${id}:check:${check.status}`]
      : []),
  ]);
