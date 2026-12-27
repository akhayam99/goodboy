import { mailWrites } from './mailWrites';
import type { LeaveMailParams } from './types';

export const leaveMail =
  () =>
  ({ workspaceId }: LeaveMailParams): void => {
    const filling = mailWrites.fillings.get(workspaceId);
    if (filling !== undefined) {
      filling.isLeft = true;
    }
  };
