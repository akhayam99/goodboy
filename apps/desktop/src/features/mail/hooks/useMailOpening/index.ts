import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly hasMailbox: boolean;
};

export const useMailOpening = ({ workspaceId, hasMailbox }: Params): boolean => {
  const [isOpening, setIsOpening] = useState(true);

  useEffect(() => {
    if (!hasMailbox) {
      return;
    }
    let isLive = true;
    void useAppStore
      .getState()
      .loadMail({ workspaceId, canOpenMail: true })
      .finally(() => {
        if (isLive) {
          setIsOpening(false);
        }
      });
    return () => {
      isLive = false;
    };
  }, [workspaceId, hasMailbox]);

  return isOpening;
};
