import type { WorkspaceId } from '@goodboy/types';
import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../store';
import { shownMailAccountsOf } from '../../../../store/slices/mail/shownMailAccountsOf';
import { isMainOrOnlyWindow } from '../../../workspace/isMainOrOnlyWindow';
import { mailCommands } from '../../mailCommands';
import { reportMailWatch } from '../../reportMailWatch';

type Params = {
  readonly workspaceId: WorkspaceId;
  readonly shownKey: string;
};

export const useMailSync = ({ workspaceId, shownKey }: Params): void => {
  const [isMain] = useState(isMainOrOnlyWindow);

  useEffect(() => {
    void useAppStore.getState().loadMail({ workspaceId });
  }, [workspaceId, shownKey]);

  useEffect(() => {
    if (!isMain || shownKey === '') {
      return;
    }
    let isLive = true;
    void shownMailAccountsOf({ workspaceId }).then(async (shown) => {
      if (isLive) {
        await mailCommands
          .watch({ accounts: shown })
          .catch((error: unknown) => reportMailWatch({ error, workspaceId }));
      }
    });
    return () => {
      isLive = false;
      void mailCommands
        .watch({ accounts: [] })
        .catch((error: unknown) => reportMailWatch({ error, workspaceId }));
    };
  }, [workspaceId, shownKey, isMain]);

  useEffect(() => {
    let isLive = true;
    let unlisten: (() => void) | null = null;
    const reload = (): void => void useAppStore.getState().loadMail({ workspaceId });
    void mailCommands.listenChanged({ onChanged: reload }).then((stop) => {
      if (!isLive) {
        stop();
        return;
      }
      unlisten = stop;
    });
    window.addEventListener('focus', reload);
    return () => {
      isLive = false;
      unlisten?.();
      window.removeEventListener('focus', reload);
    };
  }, [workspaceId]);
};
