import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import type { ToolNeed } from './state';

type Params = {
  readonly sessionId: SessionId;
  readonly need: ToolNeed;
};

export const addToolNeed =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ sessionId, need }: Params): void => {
    set((state) => {
      const held = state.toolNeeds[sessionId] ?? [];
      const same = held.find((entry) => entry.tool === need.tool);
      const next =
        same === undefined
          ? [...held, need]
          : held.map((entry) =>
              entry === same
                ? {
                    ...need,
                    isReading: same.isReading || need.isReading,
                    ids: [...same.ids, ...need.ids],
                  }
                : entry,
            );
      return { toolNeeds: { ...state.toolNeeds, [sessionId]: next } };
    });
  };
