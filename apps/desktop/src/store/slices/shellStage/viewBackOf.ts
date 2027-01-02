import { paneLeavesOf } from '@goodboy/ui';
import type { StageUndone } from './state';
import type { StageViewId } from './stagePlaceIds';
import { stagePlaceIdOf } from './stagePlaceIdOf';
import { stageViewIdOf } from './stageViewIdOf';

type Params = StageUndone & {
  readonly currentId: StageViewId | null;
};

export const viewBackOf = ({ currentId, from, to }: Params): StageViewId | null => {
  const left = paneLeavesOf({ tree: from }).map(({ id }) => stageViewIdOf({ id }));
  const back = paneLeavesOf({ tree: to }).map(({ id }) => stageViewIdOf({ id }));
  if (currentId === null || !left.includes(currentId) || back.includes(currentId)) {
    return null;
  }
  const beside = left.filter((id) => id !== currentId);
  const isOtherGrid = beside.length > 0 && !beside.some((id) => back.includes(id));
  const views = isOtherGrid ? beside : back;
  const sessions = views.filter((id) => stagePlaceIdOf({ id }) === null);
  const ranked = sessions.length > 0 ? sessions : views;
  return ranked.find((id) => !left.includes(id)) ?? ranked[0] ?? null;
};
