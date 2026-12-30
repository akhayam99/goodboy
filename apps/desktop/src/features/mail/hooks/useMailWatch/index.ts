import type { WorkspaceId } from '@goodboy/types';
import { useEffect } from 'react';
import { useAppStore } from '../../../../store';
import { refusedMailIdsOf } from '../../refusedMailIdsOf';
import { unwatchMail } from '../../unwatchMail';
import { watchMail } from '../../watchMail';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly shownKey: string;
};

export const useMailWatch = ({ workspaceId, shownKey }: Params): void => {
  const hasShown = shownKey !== '';
  const refusedKey = useAppStore((state) =>
    refusedMailIdsOf({ inbox: state.mailInboxes[workspaceId] }).join(' '),
  );

  useEffect(() => {
    if (shownKey !== '') {
      void watchMail({ workspaceId, isRestart: false });
    }
  }, [workspaceId, shownKey, refusedKey]);

  useEffect(() => {
    if (!hasShown) {
      return;
    }
    return () => void unwatchMail({ workspaceId });
  }, [workspaceId, hasShown]);
};
