import { paneNeighbourOf, type PaneNode, type PaneSide } from '@goodboy/ui';

type Params = {
  readonly tree: PaneNode | null;
  readonly id: string;
};

export const stagePlaceOf = ({ tree, id }: Params): PaneSide | null => {
  if (tree === null) {
    return null;
  }
  if (paneNeighbourOf({ tree, fromId: id, side: 'left' }) !== null) {
    return 'right';
  }
  if (paneNeighbourOf({ tree, fromId: id, side: 'top' }) !== null) {
    return 'bottom';
  }
  if (paneNeighbourOf({ tree, fromId: id, side: 'right' }) !== null) {
    return 'left';
  }
  return paneNeighbourOf({ tree, fromId: id, side: 'bottom' }) !== null ? 'top' : null;
};
