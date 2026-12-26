import { brandId, type SessionId, type WorkspaceId } from '@goodboy/types';
import { formatError } from '@goodboy/ui';
import { toolNeedAnswer } from '../../../features/connect/toolNeedAnswer';
import type { SliceDeps } from '../../slice-types';
import { changeToolNeeds } from './changeToolNeeds';
import { dropToolNeedIds } from './dropToolNeedIds';
import type { ToolNeed } from './state';

type Params = {
  readonly workspaceId: WorkspaceId | null;
  readonly tool: ToolNeed['tool'];
};

type AnswerParams = {
  readonly sessionId: SessionId;
  readonly need: ToolNeed;
};

export const meetToolNeeds = ({ set, get }: SliceDeps) => {
  const underWay = new Set<string>();
  const answer = async ({ sessionId, need }: AnswerParams): Promise<void> => {
    const { tool } = need;
    const ids = need.ids.filter((id) => !underWay.has(id));
    if (ids.length === 0) {
      return;
    }
    ids.forEach((id) => underWay.add(id));
    try {
      const settled = await toolNeedAnswer({ sessionId, tool, ids, isConnected: true });
      dropToolNeedIds({ set })({ ids: settled });
    } catch (error) {
      const failure = formatError(error);
      changeToolNeeds({
        set,
        change: ({ sessionId: id, need: held }) =>
          id === sessionId && held.tool === tool && held.ids.length > 0
            ? { ...held, failure }
            : held,
      });
    } finally {
      ids.forEach((id) => underWay.delete(id));
    }
  };
  return async ({ workspaceId, tool }: Params): Promise<void> => {
    const waiting = Object.entries(get().toolNeeds).flatMap(([id, needs]) =>
      needs
        .filter(
          (need) =>
            need.tool === tool &&
            need.ids.length > 0 &&
            (workspaceId === null || need.workspaceId === workspaceId),
        )
        .map((need) => ({ sessionId: brandId<SessionId>({ value: id }), need })),
    );
    await Promise.all(waiting.map(answer));
  };
};
