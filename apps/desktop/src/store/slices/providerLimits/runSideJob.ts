import { HelperTaskError } from '../../../features/providers/failure/HelperTaskError';
import type { SliceDeps } from '../../slice-types';
import { runHelperTask } from './runHelperTask';
import type { RunSideJobParams, SideJobAnswer } from './types';

export const runSideJob =
  ({ set, get }: SliceDeps) =>
  async <T>({
    first,
    workspaceId,
    sessionId = null,
    run,
  }: RunSideJobParams<T>): Promise<SideJobAnswer<T>> => {
    const chain = await runHelperTask({ set, get, sessionId, workspaceId, first, run });
    if (!chain.ok) {
      throw new HelperTaskError({ failure: chain.failure });
    }
    return { value: chain.value, model: chain.model };
  };
