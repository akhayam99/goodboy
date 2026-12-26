import type { WorkspaceId } from '@goodboy/types';
import { HomeBriefing } from './HomeBriefing';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const HomePage = ({ workspaceId }: Props) => (
  <HomeBriefing key={workspaceId} workspaceId={workspaceId} />
);
