import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { toolNeedAnswer } from '../../../features/connect/toolNeedAnswer';
import type { SliceDeps } from '../../slice-types';
import type { ToolNeed } from './state';

type Params = {
  readonly workspaceId: WorkspaceId | null;
  readonly tool: ToolNeed['tool'];
};

export const meetToolNeeds =
  ({ get }: Pick<SliceDeps, 'get'>) =>
  async ({ workspaceId, tool }: Params): Promise<void> => {
    const waiting = Object.entries(get().toolNeeds).flatMap(([id, needs]) =>
      needs
        .filter(
          (need) =>
            need.tool === tool && (workspaceId === null || need.workspaceId === workspaceId),
        )
        .map((need) => ({ sessionId: brandId<SessionId>({ value: id }), need })),
    );
    await Promise.allSettled(
      waiting.map(({ sessionId, need }) =>
        toolNeedAnswer({ sessionId, tool, ids: need.ids, isConnected: true }),
      ),
    );
  };
