import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAutoLevel } from '../../../../shared/hooks/useAutoLevel';
import { useMergeReachLine } from '../../../../shared/hooks/useMergeReachLine';
import { usePullRequestFromSetting } from '../../../../shared/hooks/usePullRequestFromSetting';
import { LevelChip } from '../LevelChip';
import { LevelUpgradeNotice } from '../LevelUpgradeNotice';

type Props = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
};

export const LevelSetting = ({ sessionId, workspaceId }: Props) => {
  const { level, pick } = useAutoLevel({ workspaceId, sessionId });
  const reach = useMergeReachLine({ workspaceId });
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  return (
    <LevelChip
      value={level}
      reach={reach}
      pullRequestFrom={pullRequestFrom}
      isDisabled={false}
      hasShortcut
      notice={<LevelUpgradeNotice workspaceId={workspaceId} />}
      onPick={({ next }) => void pick({ next })}
    />
  );
};
