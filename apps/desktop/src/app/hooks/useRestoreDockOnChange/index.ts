import { useEffect, useRef } from 'react';
import { restoreShellPanel } from '../../../shared/shellFocus/restoreShellPanel';

type Params = {
  readonly maximized: string | null;
  readonly open: ReadonlyArray<string>;
};

export const useRestoreDockOnChange = ({ maximized, open }: Params): void => {
  const openKey = open.join(',');
  const before = useRef(openKey);
  useEffect(() => {
    const was = before.current === '' ? [] : before.current.split(',');
    before.current = openKey;
    if (maximized === null) {
      return;
    }
    const now = openKey === '' ? [] : openKey.split(',');
    const isGone = !now.includes(maximized);
    const isAdded = now.some((key) => key !== maximized && !was.includes(key));
    if (isGone || isAdded) {
      restoreShellPanel();
    }
  }, [openKey, maximized]);
};
