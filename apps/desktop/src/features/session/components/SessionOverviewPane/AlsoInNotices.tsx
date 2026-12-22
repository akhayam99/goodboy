import { useShallow } from 'zustand/react/shallow';
import type { SessionId } from '@goodboy/types';
import { useAppStore } from '../../../../store';
import type { MountRowView } from '../../../../store/slices/project-mounts/mountRowModel';
import { selectAlsoOnBranchSessionIds } from '../../../../store/slices/project-mounts/selectors';
import { AlsoInChip } from './ProjectMountRows/AlsoInChip';

type Props = {
  readonly sessionId: SessionId;
  readonly rows: ReadonlyArray<MountRowView>;
};

export const AlsoInNotices = ({ sessionId, rows }: Props) => {
  const targets = rows
    .filter((row) => row.projectKind === 'repo' && row.branch !== '')
    .map((row) => ({
      projectId: row.projectId,
      projectName: row.projectName,
      branch: row.branch,
    }));
  const otherSessionIds = useAppStore(
    useShallow((state) => selectAlsoOnBranchSessionIds({ state, sessionId, targets })),
  );

  return (
    <>
      {otherSessionIds.map((otherSessionId) => (
        <AlsoInChip key={otherSessionId} otherSessionId={otherSessionId} targets={targets} />
      ))}
    </>
  );
};
