import { useEffect, useRef } from 'react';
import { registerOpenRecord } from '../../registerOpenRecord';
import type { ObjectMenuTrigger, RecordActionTarget } from '../../types';
import { useObjectMenuTrigger } from '../../useObjectMenuTrigger';

type Params = {
  readonly target: RecordActionTarget;
  readonly anchorKey: string;
};

export const useOpenRecordMenu = ({ target, anchorKey }: Params): ObjectMenuTrigger => {
  const menu = useObjectMenuTrigger({ target, anchorKey });
  const latestTarget = useRef(target);
  latestTarget.current = target;
  useEffect(
    () => registerOpenRecord({ key: anchorKey, read: () => latestTarget.current }),
    [anchorKey],
  );
  return menu;
};
