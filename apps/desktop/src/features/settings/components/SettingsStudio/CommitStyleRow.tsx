import { RESOLVE_COMMIT_STYLES, type WorkspaceId } from '@goodboy/types';
import { Listbox } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import { replySettingsOf } from '../../../resolve/replySettings';
import { COMMIT_STYLE_LABEL } from '../../../resolve/replySettingsCopy';
import { useWorkspaceOverrideSave } from '../../hooks/useWorkspaceOverrideSave';
import { WorkspaceFieldRow } from './WorkspaceFieldRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

const OPTIONS = RESOLVE_COMMIT_STYLES.map((style) => ({
  value: style,
  label: COMMIT_STYLE_LABEL[style],
}));

export const CommitStyleRow = ({ workspaceId }: Props) => {
  const saved = useAppStore(
    (state) =>
      replySettingsOf({ layers: [state.workspaceOverrides[workspaceId] ?? null] }).commitStyle,
  );
  const save = useWorkspaceOverrideSave({
    workspaceId,
    field: 'resolveCommitStyle',
    saved,
    patchOf: ({ value }) => ({ resolveCommitStyle: value }),
  });
  return (
    <WorkspaceFieldRow workspaceId={workspaceId} field="resolveCommitStyle">
      <Listbox
        size="sm"
        ariaLabel="A fix for a comment lands as"
        value={save.value}
        options={OPTIONS}
        onChange={(style) => void save.save({ value: style })}
      />
    </WorkspaceFieldRow>
  );
};
