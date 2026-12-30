import type { SetFn } from '../../slice-types';
import { teamThreadKeyOf } from './teamThreadKeyOf';
import type { NoteTeamTaskParams } from './types';

type Params = {
  readonly set: SetFn;
};

export const noteTeamTask = ({ set }: Params) => {
  return async ({ task, ...thread }: NoteTeamTaskParams): Promise<void> => {
    const key = teamThreadKeyOf(thread);
    set((state) => ({ teamTasks: { ...state.teamTasks, [key]: task } }));
  };
};
