import { paneNeighbourOf, type PaneSide } from '@goodboy/ui';
import type { StageAddress } from './stageAddress';
import { selectStageViewTree } from './selectStageViewTree';

type Params = {
  readonly state: StageAddress;
  readonly id: string;
};

const SIDES: ReadonlyArray<PaneSide> = ['left', 'right', 'top', 'bottom'];

export const stageMovesOf = ({ state, id }: Params): ReadonlyArray<PaneSide> => {
  const tree = selectStageViewTree({ state });
  return SIDES.filter((side) => paneNeighbourOf({ tree, fromId: id, side }) !== null);
};
