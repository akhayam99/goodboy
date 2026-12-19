import type { WorkspaceId } from '@goodboy/types';
import { LEVEL_REACH } from '../../utils/levelReach';
import { useMergeReachSetting } from '../useMergeReachSetting';

type Params = {
  readonly workspaceId: WorkspaceId;
};

export const useMergeReachLine = ({ workspaceId }: Params): string =>
  LEVEL_REACH[useMergeReachSetting({ workspaceId })];
