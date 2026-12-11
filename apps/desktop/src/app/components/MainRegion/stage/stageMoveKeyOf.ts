import type { PaneSide } from '@goodboy/ui';

type Params = {
  readonly key: string;
};

const SIDES = {
  ArrowLeft: 'left',
  ArrowRight: 'right',
  ArrowUp: 'top',
  ArrowDown: 'bottom',
} as const satisfies Record<string, PaneSide>;

export const stageMoveKeyOf = ({ key }: Params): PaneSide | null =>
  key === 'ArrowLeft' || key === 'ArrowRight' || key === 'ArrowUp' || key === 'ArrowDown'
    ? SIDES[key]
    : null;
