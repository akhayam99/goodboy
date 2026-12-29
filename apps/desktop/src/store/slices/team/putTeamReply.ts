import type { SetFn } from '../../slice-types';
import type { TeamReply } from './state';

type Params = {
  readonly set: SetFn;
  readonly key: string;
  readonly reply: TeamReply | null;
};

export const putTeamReply = ({ set, key, reply }: Params): void => {
  set((state) => {
    const { [key]: _, ...others } = state.teamReplies;
    return { teamReplies: reply === null ? others : { ...others, [key]: reply } };
  });
};
