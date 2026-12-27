import { brandId, type SessionId } from '@goodboy/types';
import type { SetFn } from '../integrations/types';
import type { ToolNeed, ToolNeedsState } from './state';

type ChangeParams = {
  readonly sessionId: SessionId;
  readonly need: ToolNeed;
};

type Params = {
  readonly set: SetFn;
  readonly change: (params: ChangeParams) => ToolNeed;
};

type NeedParams = {
  readonly need: ToolNeed;
};

const isWanted = ({ need }: NeedParams): boolean => need.isOpen || need.ids.length > 0;

export const changeToolNeeds = ({ set, change }: Params): void => {
  set((state): ToolNeedsState => {
    const next = Object.entries(state.toolNeeds).flatMap(([id, needs]) => {
      const sessionId = brandId<SessionId>({ value: id });
      const left = needs
        .map((need) => change({ sessionId, need }))
        .filter((need) => isWanted({ need }));
      return left.length === 0 ? [] : [[sessionId, left] as const];
    });
    return { toolNeeds: Object.fromEntries(next) };
  });
};
