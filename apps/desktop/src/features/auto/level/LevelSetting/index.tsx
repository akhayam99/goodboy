import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAutoLevel } from '../../../../shared/hooks/useAutoLevel';
import { LevelChip } from '../LevelChip';
import { LEVEL_REACH } from '../levelCopy';
import { LevelUpgradeNotice } from '../LevelUpgradeNotice';

type Props = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
};

export const LevelSetting = ({ sessionId, workspaceId }: Props) => {
  const { level, pick } = useAutoLevel({ workspaceId, sessionId });
  return (
    <LevelChip
      value={level}
      reach={LEVEL_REACH}
      isDisabled={false}
      hasShortcut
      notice={<LevelUpgradeNotice workspaceId={workspaceId} />}
      onPick={({ next }) => void pick({ next })}
    />
  );
};
