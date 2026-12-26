import type { WorkspaceId } from '@goodboy/types';
import { usePullRequestFromSetting } from '../../../../shared/hooks/usePullRequestFromSetting';
import { SettingRow } from '../../../settings/settingRow';
import { LEVEL_COPY } from '../../../auto/level/levelCopy';
import { LevelChip } from '../../../auto/level/LevelChip';
import { LevelUpgradeNotice } from '../../../auto/level/LevelUpgradeNotice';
import { useStopsLevel } from '../../hooks/useStopsLevel';
import { LEVEL_SETTING_COPY } from '../../levelSettingCopy';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const DefaultLevelSetting = ({ workspaceId }: Props) => {
  const { level, isBusy, pick } = useStopsLevel({ workspaceId });
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  return (
    <SettingRow
      label={LEVEL_SETTING_COPY.label}
      rowKey="stops-for-ok"
      help={LEVEL_COPY[level].help}
    >
      <LevelChip
        value={level}
        reach={null}
        pullRequestFrom={pullRequestFrom}
        isDisabled={isBusy}
        hasShortcut={false}
        isNameShown
        notice={<LevelUpgradeNotice workspaceId={workspaceId} />}
        onPick={({ next }) => void pick({ next })}
      />
    </SettingRow>
  );
};
