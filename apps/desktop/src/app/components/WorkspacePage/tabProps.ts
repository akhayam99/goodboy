import type { WorkspaceId } from '@goodboy/types';

export type WorkspaceTabProps = {
  readonly workspaceId: WorkspaceId;
  readonly section: string | null;
  readonly requestClose: () => void;
};
