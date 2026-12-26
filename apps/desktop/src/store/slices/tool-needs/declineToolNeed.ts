import type { SessionId } from '@goodboy/types';
import { toolNeedAnswer } from '../../../features/connect/toolNeedAnswer';
import type { SliceDeps } from '../../slice-types';
import { closeToolNeed } from './closeToolNeed';
import type { ToolNeed } from './state';

type Params = {
  readonly sessionId: SessionId;
  readonly tool: ToolNeed['tool'];
};

export const declineToolNeed =
  ({ set, get }: SliceDeps) =>
  async ({ sessionId, tool }: Params): Promise<void> => {
    const need = (get().toolNeeds[sessionId] ?? []).find((entry) => entry.tool === tool);
    if (need === undefined) {
      return;
    }
    await toolNeedAnswer({ sessionId, tool, ids: need.ids, isConnected: false });
    closeToolNeed({ set })({ sessionId, tool });
  };
