import { DEFAULT_AUTO_LEVEL, pullRequestLineOf } from '@goodboy/core/auto';
import type { WorkspaceId } from '@goodboy/types';
import { Listbox } from '@goodboy/ui';
import { useAppStore } from '../../../../../store';
import { parseAutoLevelSetting } from '../../../../../store/runtime/auto/level/parseAutoLevelSetting';
import { usePullRequestFrom } from '../../../hooks/usePullRequestFrom';
import { PULL_REQUEST_FROM_LABEL, PULL_REQUEST_FROM_OPTIONS } from '../../../pullRequestFromCopy';
import { SettingRow } from '../SettingRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const PullRequestFromRow = ({ workspaceId }: Props) => {
  const save = usePullRequestFrom({ workspaceId });
  const level = useAppStore(
    (state) =>
      parseAutoLevelSetting({ raw: state.workspaceValues[workspaceId]?.['auto.level'] ?? null })
        .defaultLevel ?? DEFAULT_AUTO_LEVEL,
  );
  return (
    <SettingRow
      label={PULL_REQUEST_FROM_LABEL}
      rowKey="pull-request-from"
      help={pullRequestLineOf({ level, from: save.value })}
      save={save}
    >
      <Listbox
        size="sm"
        value={save.value}
        options={PULL_REQUEST_FROM_OPTIONS}
        onChange={(value) => void save.save({ value })}
        ariaLabel={PULL_REQUEST_FROM_LABEL}
      />
    </SettingRow>
  );
};
