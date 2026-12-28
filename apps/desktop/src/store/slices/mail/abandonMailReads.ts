import type { WorkspaceId } from '@goodboy/types';
import { mailWrites } from './mailWrites';

type Params = {
  readonly workspaceIds: ReadonlySet<WorkspaceId>;
};

export const abandonMailReads = ({ workspaceIds }: Params): void => {
  for (const workspaceId of workspaceIds) {
    const filling = mailWrites.fillings.get(workspaceId);
    if (filling !== undefined) {
      filling.isLeft = true;
      filling.isAgain = false;
      mailWrites.fillings.delete(workspaceId);
    }
    mailWrites.loads.cancel({ key: `inbox:${workspaceId}` });
  }
};
