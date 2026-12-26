import type { SessionId, WorkspaceId } from '@goodboy/types';
import { useAutoLevel } from '../../../../shared/hooks/useAutoLevel';
import { LEVEL_REACH } from '../../../../shared/utils/levelReach';
import { useMergeReachSetting } from '../../../../shared/hooks/useMergeReachSetting';
import { usePullRequestFromSetting } from '../../../../shared/hooks/usePullRequestFromSetting';
import { useModeHold } from '../../../../shared/hooks/useModeHold';
import { MakeDefaultLine } from '../../../../shared/components/MakeDefaultLine';
import { useAppStore } from '../../../../store';
import { LEVEL_COPY } from '../levelCopy';
import { LevelChip } from '../LevelChip';
import { LevelUpgradeNotice } from '../LevelUpgradeNotice';

type Props = {
  readonly sessionId: SessionId;
  readonly workspaceId: WorkspaceId;
};

export const LevelSetting = ({ sessionId, workspaceId }: Props) => {
  const { level, workspaceLevel, pick } = useAutoLevel({ workspaceId, sessionId });
  const changeStopsLevel = useAppStore((state) => state.changeStopsLevel);
  const place = useAppStore(
    (state) =>
      state.workspaces.find((workspace) => workspace.id === workspaceId)?.name ?? 'this workspace',
  );
  const reach = LEVEL_REACH[useMergeReachSetting({ workspaceId })];
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  const hold = useModeHold({ workspaceId, sessionId });
  return (
    <LevelChip
      value={level}
      reach={reach}
      pullRequestFrom={pullRequestFrom}
      hold={hold}
      isDisabled={false}
      hasShortcut
      notice={<LevelUpgradeNotice workspaceId={workspaceId} />}
      footer={
        <MakeDefaultLine
          picked={level}
          saved={workspaceLevel}
          place={place}
          labelOf={({ value }) => LEVEL_COPY[value].name}
          onSave={({ value }) => changeStopsLevel({ workspaceId, level: value })}
        />
      }
      onPick={({ next }) => void pick({ next })}
    />
  );
};
