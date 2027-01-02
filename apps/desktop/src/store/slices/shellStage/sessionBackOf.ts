import { paneLeavesOf } from '@goodboy/ui';
import { brandId, type SessionId } from '@goodboy/types';
import type { StageUndone } from './state';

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
  const next = back.find((id) => !left.includes(id)) ?? back[0];
  return next === undefined ? null : brandId<SessionId>({ value: next });
};
