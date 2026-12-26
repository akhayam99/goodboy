import { useEffect, useState } from 'react';
import { worktreeKeepsChange } from '../../../worktree/worktreeKeepsChange';

type Params = {
  readonly folder: string | null;
  readonly path: string | null;
};

export const useIsChangeKept = ({ folder, path }: Params): boolean => {
  const [keptKey, setKeptKey] = useState<string | null>(null);
  const key = folder === null || path === null ? null : `${folder}\n${path}`;
  useEffect(() => {
    if (folder === null || path === null) {
      return;
    }
    let isLatest = true;
    worktreeKeepsChange({ worktreePath: folder, path }).then(
      (isKept) => {
        if (isLatest) {
          setKeptKey(isKept ? `${folder}\n${path}` : null);
        }
      },
      () => {
        if (isLatest) {
          setKeptKey(null);
        }
      },
    );
    return () => {
      isLatest = false;
    };
  }, [folder, path]);
  return key !== null && keptKey === key;
};
