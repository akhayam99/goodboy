import { brandId, type WorkspaceId } from '@goodboy/types';
import type { TeamThreadParams } from './types';

type Params = {
  readonly key: string;
};

export const teamThreadPlaceOf = ({ key }: Params): TeamThreadParams | null => {
  const [workspace = '', channelId = '', threadTs = '', ...rest] = key.split(':');
  if (workspace === '' || channelId === '' || threadTs === '' || rest.length > 0) {
    return null;
  }
  return { workspaceId: brandId<WorkspaceId>({ value: workspace }), channelId, threadTs };
};
