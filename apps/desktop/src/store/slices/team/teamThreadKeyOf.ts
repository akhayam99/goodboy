import type { TeamThreadParams } from './types';

export const teamThreadKeyOf = ({ workspaceId, channelId, threadTs }: TeamThreadParams): string =>
  [workspaceId, channelId, threadTs].join(':');
