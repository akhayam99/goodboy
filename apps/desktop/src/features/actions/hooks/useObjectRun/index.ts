import { useAppStore } from '../../../../store';
import { actionRunKeyOf } from '../../actionRunKeyOf';
import { usePendingRun, type PendingRun } from '../usePendingRun';
import type { ObjectTarget } from '../../types';

type Params = {
  readonly target: ObjectTarget | null;
};

export const useObjectRun = ({ target }: Params): PendingRun | null => {
  const key = useAppStore((state) => (target === null ? null : actionRunKeyOf({ target, state })));
  return usePendingRun({ key });
};
