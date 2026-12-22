import type { HostActionOutcome } from '@goodboy/core/auto';
import type { MountId, SessionId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import type { AppStore } from '../../../store';

type Params = Readonly<{
  closePr: AppStore['closePr'];
  sessionId: SessionId;
  mountId: MountId;
  prNumber: number;
  label: string;
}>;

export const closeHostAction = async ({
  closePr,
  sessionId,
  mountId,
  prNumber,
  label,
}: Params): Promise<HostActionOutcome> => {
  try {
    await closePr(sessionId, prNumber, { mountId, isByLead: true });
  } catch (error) {
    return { kind: 'failed', line: `Could not ${label}: ${formatError(error)}` };
  }
  return { kind: 'done', line: `Did ${label}` };
};
