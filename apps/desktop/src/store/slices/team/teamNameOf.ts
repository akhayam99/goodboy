import type { WorkspaceId } from '@goodboy/types';
import type { TeamRow } from '../../../features/team/rows/teamRowTypes';
import type { GetFn } from '../../slice-types';

type Params = {
  readonly get: GetFn;
  readonly workspaceId: WorkspaceId;
  readonly row: Pick<TeamRow, 'person'>;
};

export const teamNameOf = async ({
  get,
  workspaceId,
  row: { person },
}: Params): Promise<string> => {
  const find = (): string | undefined =>
    get().slackUsers[workspaceId]?.find(({ id }) => id === person.userId)?.name;
  const known = find();
  if (known !== undefined) {
    return known;
  }
  await get().refreshSlackUsers({ workspaceId });
  return find() ?? 'Someone';
};
