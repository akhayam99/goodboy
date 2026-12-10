import type { PaneSide } from '@goodboy/ui';

type Params = {
  readonly side: PaneSide;
};

const NAMES = {
  left: 'Open left',
  right: 'Open right',
  top: 'Open on top',
  bottom: 'Open at the bottom',
} as const satisfies Record<PaneSide, string>;

export const stageSideNameOf = ({ side }: Params): string => NAMES[side];
