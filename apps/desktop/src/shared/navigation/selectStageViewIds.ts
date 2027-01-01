import { paneLeavesOf } from '@goodboy/ui';
import type { StageViewId } from '../../store/slices/shellStage/stagePlaceIds';
import { stageViewIdOf } from '../../store/slices/shellStage/stageViewIdOf';
import type { StageAddress } from './stageAddress';
import { selectStageBaseTree } from './selectStageBaseTree';
import { stageViewKeyOf } from './stageViewKeyOf';

type Params = {
  readonly state: Omit<StageAddress, 'drawerGrid' | 'appStudio'>;
};

const NONE: ReadonlyArray<StageViewId> = [];

export const selectStageViewIds = ({ state }: Params): ReadonlyArray<StageViewId> => {
  const key = stageViewKeyOf({ state });
  const tree = key === null ? null : selectStageBaseTree({ state });
  if (key === null || tree === null) {
    return NONE;
  }
  const ids = paneLeavesOf({ tree }).map(({ id }) => stageViewIdOf({ id }));
  return ids.includes(key) ? ids : NONE;
};
