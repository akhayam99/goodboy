import type { WorkspaceId } from '@goodboy/types';
import { useMailSync } from '../hooks/useMailSync';

type Props = {
  readonly workspaceId: WorkspaceId;
  readonly shownKey: string;
};

export const MailWatch = ({ workspaceId, shownKey }: Props) => {
  useMailSync({ workspaceId, shownKey });
  return null;
};
