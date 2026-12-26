import { useEffect, useState } from 'react';
import {
  NO_CHANGE_FACTS,
  worktreeChangeFacts,
  type ChangeFacts,
} from '../../../worktree/worktreeChangeFacts';

type Params = {
  readonly folder: string | null;
  readonly path: string | null;
  readonly isReplaced: boolean;
};

type Known = Readonly<{ key: string; facts: ChangeFacts }>;

export const useChangeFacts = ({ folder, path, isReplaced }: Params): ChangeFacts => {
  const [known, setKnown] = useState<Known | null>(null);
  const key = `${folder ?? ''}\n${path ?? ''}\n${isReplaced}`;
  useEffect(() => {
    if (folder === null || path === null) {
      return;
    }
    let isLatest = true;
    worktreeChangeFacts({ worktreePath: folder, path, isReplaced }).then(
      (facts) => {
        if (isLatest) {
          setKnown({ key, facts });
        }
      },
      () => {
        if (isLatest) {
          setKnown(null);
        }
      },
    );
    return () => {
      isLatest = false;
    };
  }, [folder, isReplaced, key, path]);
  return known !== null && known.key === key ? known.facts : NO_CHANGE_FACTS;
};
