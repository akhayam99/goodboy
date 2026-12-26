import type { WorkspaceId } from '@goodboy/types';
import { HomeDesk } from './HomeDesk';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const HomePage = ({ workspaceId }: Props) => (
  <HomeDesk key={workspaceId} workspaceId={workspaceId} />
);
