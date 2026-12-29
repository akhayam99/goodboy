import type { TeamPerson, TeamThreadKey, WorkspaceId } from '@goodboy/types';

type Params = TeamThreadKey & {
  readonly workspaceId: WorkspaceId;
  readonly person: Pick<TeamPerson, 'teamId'>;
};

export const teamAlertKeyOf = ({ workspaceId, person, channelId, threadTs }: Params): string =>
  `team:${workspaceId}:${person.teamId}:${channelId}:${threadTs}`;
