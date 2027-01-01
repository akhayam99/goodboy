import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import type { StageUndone } from './state';
import { stagePlaceIdOf } from './stagePlaceIdOf';

type Params = StageUndone & {
  readonly currentId: SessionId | null;
};

export const sessionBackOf = ({ currentId, from, to }: Params): SessionId | null => {
  const left = paneLeavesOf({ tree: from }).map(({ id }) => id);
  const back = paneLeavesOf({ tree: to }).map(({ id }) => id);
  const isLeftOut = currentId !== null && left.includes(currentId) && !back.includes(currentId);
  if (!isLeftOut || back.length < 2) {
    return null;
  }
  const cells = back.filter((id) => stagePlaceIdOf({ id }) === null);
  const next = cells.find((id) => !left.includes(id)) ?? cells[0];
  return next === undefined ? null : brandId<SessionId>({ value: next });
};
