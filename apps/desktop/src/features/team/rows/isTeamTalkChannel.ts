import type { TeamChannel } from './teamSnapshot';

type Params = {
  readonly channel: Pick<TeamChannel, 'kind'>;
};

export const isTeamTalkChannel = ({ channel: { kind } }: Params): boolean =>
  kind === 'direct' || kind === 'group';
