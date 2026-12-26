import type { SessionId } from '@goodboy/types';
import type { SliceDeps } from '../../slice-types';
import type { ToolNeed } from './state';

type Params = {
  readonly sessionId: SessionId;
  readonly need: Pick<ToolNeed, 'tool' | 'workspaceId' | 'isReading' | 'ids'>;
};

export const addToolNeed =
  ({ set }: Pick<SliceDeps, 'set'>) =>
  ({ sessionId, need }: Params): void => {
    set((state) => {
      const held = state.toolNeeds[sessionId] ?? [];
      const same = held.find((entry) => entry.tool === need.tool);
      const next =
        same === undefined
          ? [...held, { ...need, isOpen: false, failure: null }]
          : held.map((entry) =>
              entry === same
                ? {
                    ...same,
                    isReading: need.isReading || (same.isReading && same.ids.length > 0),
                    ids: [...same.ids, ...need.ids.filter((id) => !same.ids.includes(id))],
                  }
                : entry,
            );
      return { toolNeeds: { ...state.toolNeeds, [sessionId]: next } };
    });
  };
