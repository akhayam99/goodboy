import type { TeamChatTurn } from '../work/teamChatTypes';

type Params = {
  readonly turns: ReadonlyArray<Pick<TeamChatTurn, 'id' | 'status' | 'check'>>;
  readonly besides?: string;
};

export const isThreadBusy = ({ turns, besides }: Params): boolean =>
  turns.some(
    ({ id, status, check }) =>
      (id !== besides && status === 'running') || check?.status === 'running',
  );
