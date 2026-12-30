import type { TeamRights } from '../../team/rows/teamSnapshot';

type Params = {
  readonly rights: Pick<TeamRights, 'canReply' | 'canReact'> | null;
};

export const slackKeyLimitOf = ({ rights }: Params): string | null => {
  if (rights?.canReply !== false) {
    return null;
  }
  return rights.canReact === true ? "This key can't send messages" : 'This key can only read Slack';
};
