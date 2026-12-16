import type { PaneSide } from '@goodboy/ui';

type Params = {
  readonly side: PaneSide;
  readonly title: string;
};

export const stageSideNameOf = ({ side, title }: Params): string => {
  if (side === 'left') {
    return `Left of ${title}`;
  }
  if (side === 'right') {
    return `Right of ${title}`;
  }
  return side === 'top' ? `Above ${title}` : `Under ${title}`;
};
