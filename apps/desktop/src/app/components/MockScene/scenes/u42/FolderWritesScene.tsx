import { useEffect, useState } from 'react';
import { useAppStore } from '../../../../../store';
import {
  CTX_PAYMENTS_MOUNT_ID,
  CTX_SESSION,
  CTX_SESSION_ID,
  seedContextBase,
} from '../brand/contextBase';
import { DiffStage } from '../brand/DiffStage';
import { ShellFrame } from '../shellChrome';
import { folderWritesHandlers, LOCK_CONTENT, LOCK_PATH } from './folderWritesHandlers';

type Props = {
  readonly isRestored?: boolean;
  readonly isRefused?: boolean;
};

const HOLD_MS = 10 * 60_000;

export const FolderWritesScene = ({ isRestored = false, isRefused = false }: Props) => {
  const [handlers] = useState(() => folderWritesHandlers({ isRestored, isRefused }));
  const [isReady, setIsReady] = useState(false);
  useEffect(() => {
    seedContextBase({ lens: 'branch' });
    useAppStore.setState({
      branchTab: { [CTX_SESSION_ID]: 'files' },
      branchThreadId: {},
      diffFocus: {},
      diffComments: { [CTX_SESSION_ID]: [] },
      loadDiffComments: async () => undefined,
      sessionPhaseRuns: { [CTX_SESSION_ID]: [] },
      commitPanelMountId: isRestored ? CTX_PAYMENTS_MOUNT_ID : null,
      mountRestoredFiles: isRestored
        ? { [CTX_PAYMENTS_MOUNT_ID]: [{ path: LOCK_PATH, base: 'main', content: LOCK_CONTENT }] }
        : {},
    });
    setIsReady(true);
  }, [isRestored]);
  return isReady ? (
    <ShellFrame
      session={CTX_SESSION}
      main={<DiffStage handlers={handlers} centerNote={false} holdMs={HOLD_MS} />}
    />
  ) : null;
};
