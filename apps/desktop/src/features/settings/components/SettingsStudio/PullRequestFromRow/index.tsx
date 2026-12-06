import type { WorkspaceId } from '@goodboy/types';
import { Listbox } from '@goodboy/ui';
import { usePullRequestFrom } from '../../../hooks/usePullRequestFrom';
import {
  PULL_REQUEST_FROM_HELP,
  PULL_REQUEST_FROM_LABEL,
  PULL_REQUEST_FROM_OPTIONS,
} from '../../../pullRequestFromCopy';
import { SettingRow } from '../SettingRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

export const PullRequestFromRow = ({ workspaceId }: Props) => {
  const save = usePullRequestFrom({ workspaceId });
  return (
    <SettingRow
      label={PULL_REQUEST_FROM_LABEL}
      rowKey="pull-request-from"
      help={PULL_REQUEST_FROM_HELP}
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
