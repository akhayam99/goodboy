import { DOCK_BOTTOM_HEIGHT_PX } from '@goodboy/ui';
import { EMPTY_DRAWER_GRID } from './state';
import type { SetFn } from './types';

type Params = {
  readonly set: SetFn;
};

type ResizeParams = {
  readonly height: number;
};

export const resizeDockBottom = ({ set }: Params) => {
  return ({ height }: ResizeParams): void => {
    set((state) => {
      const grid = state.drawerGrid ?? EMPTY_DRAWER_GRID;
      const rounded = Math.round(height);
      if (
        !Number.isFinite(rounded) ||
        rounded < DOCK_BOTTOM_HEIGHT_PX.min ||
        grid.bottom?.height === rounded
      ) {
        return state;
      }
      return {
        drawerGrid: { ...grid, bottom: { keys: grid.bottom?.keys ?? [], height: rounded } },
      };
    });
  };
};
