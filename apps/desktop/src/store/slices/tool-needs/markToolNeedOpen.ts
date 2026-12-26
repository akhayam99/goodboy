import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import { changeToolNeeds } from './changeToolNeeds';
import type { ToolNeed } from './state';

type Params = {
  readonly sessionId: SessionId;
  readonly tool: ToolNeed['tool'];
  readonly isOpen: boolean;
};

export const markToolNeedOpen =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ sessionId, tool, isOpen }: Params): void =>
    changeToolNeeds({
      set,
      change: ({ sessionId: id, need }) =>
        id === sessionId && need.tool === tool ? { ...need, isOpen } : need,
    });
