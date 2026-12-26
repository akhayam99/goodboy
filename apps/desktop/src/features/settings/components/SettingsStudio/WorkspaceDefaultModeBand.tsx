import { useCallback } from 'react';
import type { WorkspaceId } from '@goodboy/types';
import { Band, SegmentedTabs } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import {
  DEFAULT_PERMISSION_MODE,
  MODE_COPY,
  PICKER_MODES,
  pickerModeOf,
  type PickerMode,
} from '../../../../shared/copy/modeCopy';
import { DEFAULT_MODE_COPY } from '../../../../shared/copy/defaultModeCopy';
import { useSettingSave } from '../../hooks/useSettingSave';
import { settingRowKey } from '../../settingRowKey';
import { WorkspaceFieldRow } from './WorkspaceFieldRow';

type Props = {
  readonly workspaceId: WorkspaceId;
};

type ValueParams = {
  readonly value: PickerMode;
};

export const WorkspaceDefaultModeBand = ({ workspaceId }: Props) => {
  const saved = useAppStore((state): PickerMode => {
    const mode = state.workspaces.find(
      (workspace) => workspace.id === workspaceId,
    )?.defaultPermissionMode;
    return mode == null ? DEFAULT_PERMISSION_MODE : pickerModeOf({ mode });
  });
  const setWorkspacePermissionDefault = useAppStore((state) => state.setWorkspacePermissionDefault);
  const write = useCallback(
    async ({ value }: ValueParams): Promise<void> => {
      await setWorkspacePermissionDefault({ workspaceId, mode: value });
    },
    [setWorkspacePermissionDefault, workspaceId],
  );
  const save = useSettingSave({
    rowKey: settingRowKey({ workspaceId, row: 'permissionMode' }),
    saved,
    write,
    display: ({ value }) => MODE_COPY[value].label,
    failureTitle: "Couldn't save the default for new sessions",
    workspaceId,
  });
  return (
    <Band
      inset="content"
      label={DEFAULT_MODE_COPY.band}
      ariaLabel={DEFAULT_MODE_COPY.band}
      headingLevel={2}
    >
      <WorkspaceFieldRow
        workspaceId={workspaceId}
        field="permissionMode"
        help={`${MODE_COPY[save.value].promise} ${DEFAULT_MODE_COPY.rule}`}
      >
        <SegmentedTabs
          ariaLabel={DEFAULT_MODE_COPY.label}
          size="sm"
          value={save.value}
          options={PICKER_MODES.map((mode) => ({ value: mode, label: MODE_COPY[mode].label }))}
          onChange={(mode) => void save.save({ value: mode })}
        />
      </WorkspaceFieldRow>
    </Band>
  );
};
