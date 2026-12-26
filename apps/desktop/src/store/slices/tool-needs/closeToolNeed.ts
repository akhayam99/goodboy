import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import type { ToolNeed } from './state';

type Params = {
  readonly sessionId: SessionId;
  readonly tool: ToolNeed['tool'];
};

export const closeToolNeed =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ sessionId, tool }: Params): void => {
    set((state) => {
      const { [sessionId]: held = [], ...others } = state.toolNeeds;
      const left = held.filter((need) => need.tool !== tool);
      return { toolNeeds: left.length === 0 ? others : { ...others, [sessionId]: left } };
    });
  };
