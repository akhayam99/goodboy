import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAutoLevel } from '../../../../shared/hooks/useAutoLevel';
import { useMergeReachLine } from '../../../../shared/hooks/useMergeReachLine';
import { LevelChip } from '../LevelChip';
import { LevelUpgradeNotice } from '../LevelUpgradeNotice';

type Props = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
};

export const LevelSetting = ({ sessionId, workspaceId }: Props) => {
  const { level, pick } = useAutoLevel({ workspaceId, sessionId });
  const reach = useMergeReachLine({ workspaceId });
  return (
    <LevelChip
      value={level}
      reach={reach}
      isDisabled={false}
      hasShortcut
      notice={<LevelUpgradeNotice workspaceId={workspaceId} />}
      onPick={({ next }) => void pick({ next })}
    />
  );
};
