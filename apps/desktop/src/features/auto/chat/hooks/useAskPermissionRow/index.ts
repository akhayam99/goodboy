import { useEffect, useState } from 'react';
import type { AutoTreeId } from '@goodboy/types';
import { useAppStore } from '../../../../../store';
import { LEVEL_COPY, LEVEL_TITLE } from '../../../level/levelCopy';

type Params = {
  readonly treeId: AutoTreeId;
};

const UNREAD = "Couldn't read the level";

export const useAskPermissionRow = ({ treeId }: Params): string | null => {
  const readPermissions = useAppStore((state) => state.readLeadPermissions);
  const [text, setText] = useState<string | null>(null);

  useEffect(() => {
    let isCurrent = true;
    const read = async (): Promise<void> => {
      try {
        const { level } = await readPermissions({ target: { treeId } });
        if (isCurrent) {
          setText(`${LEVEL_TITLE} ${level}, ${LEVEL_COPY[level].name}`);
        }
      } catch {
        if (isCurrent) {
          setText(UNREAD);
        }
      }
    };
    setText(null);
    void read();
    return () => {
      isCurrent = false;
    };
  }, [readPermissions, treeId]);

  return text;
};
