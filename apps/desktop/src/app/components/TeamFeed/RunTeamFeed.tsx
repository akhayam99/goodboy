import type { WorkspaceId } from '@goodboy/types';
import { useTeamFeed } from '../../../features/team/hooks/useTeamFeed';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly slackKey: string;
};

export const RunTeamFeed = ({ workspaceId, slackKey }: Props) => {
  useTeamFeed({ workspaceId, slackKey });
  return null;
};
