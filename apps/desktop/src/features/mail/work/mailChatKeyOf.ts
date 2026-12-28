import type { WorkspaceId } from '@goodboy/types';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly rowHash: string;
};

export const mailChatKeyOf = ({ workspaceId, rowHash }: Params): string =>
  `${workspaceId}:${rowHash}`;
