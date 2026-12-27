import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import { selectMountForPath } from '../../../../store/slices/project-mounts/selectors';
import { CommitPanel } from '.';

type Props = {
  readonly sessionId: SessionId;
  readonly worktreePath: string;
};

export const OpenCommitPanel = ({ sessionId, worktreePath }: Props) => {
  const mountId = useAppStore((s) => {
    const mount = selectMountForPath({ state: s, sessionId, path: worktreePath });
    return mount !== null && mount.mountId === s.commitPanelMountId ? mount.mountId : null;
  });
  return mountId === null ? null : (
    <CommitPanel
      key={mountId}
      sessionId={sessionId}
      mountId={mountId}
      worktreePath={worktreePath}
    />
  );
};
