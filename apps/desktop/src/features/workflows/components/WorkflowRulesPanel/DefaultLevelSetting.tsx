import type { WorkspaceId } from '@goodboy/types';
import { usePullRequestFromSetting } from '../../../../shared/hooks/usePullRequestFromSetting';
import { SettingRow } from '../../../settings/settingRow';
import { LevelChip } from '../../../auto/level/LevelChip';
import { LEVEL_COPY } from '../../../auto/level/levelCopy';
import { LevelUpgradeNotice } from '../../../auto/level/LevelUpgradeNotice';
import { useStopsLevel } from '../../hooks/useStopsLevel';
import { LEVEL_SETTING_COPY } from '../../levelSettingCopy';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const DefaultLevelSetting = ({ workspaceId }: Props) => {
  const { stops, isBusy, pick } = useStopsLevel({ workspaceId });
  const pullRequestFrom = usePullRequestFromSetting({ workspaceId });
  const value = stops.kind === 'same' ? stops.level : stops.lead;
  const help =
    stops.kind === 'split'
      ? LEVEL_SETTING_COPY.split({ workflow: stops.workflow, lead: stops.lead })
      : `${LEVEL_COPY[value].help} ${LEVEL_SETTING_COPY.help}`;
  return (
    <SettingRow label={LEVEL_SETTING_COPY.label} rowKey="stops-for-ok" help={help}>
      <LevelChip
        value={value}
        reach={null}
        pullRequestFrom={pullRequestFrom}
        isDisabled={isBusy}
        hasShortcut={false}
        notice={<LevelUpgradeNotice workspaceId={workspaceId} />}
        onPick={({ next }) => void pick({ next })}
      />
    </SettingRow>
  );
};
