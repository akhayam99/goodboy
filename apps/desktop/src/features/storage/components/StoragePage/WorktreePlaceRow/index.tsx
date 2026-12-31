import { useId } from 'react';
import { Button } from '@goodboy/ui';
import { SettingRow } from '../../../../settings/settingRow';
import { useWorktreePlace } from './useWorktreePlace';
import { WorktreePlaceHelp } from './WorktreePlaceHelp';

export const WorktreePlaceRow = () => {
  const { place, error, isChanging, change, reset } = useWorktreePlace();
  const errorId = useId();
  if (place === null) {
    return null;
  }
  return (
    <SettingRow
      label="Folder for new worktrees"
      rowKey="worktree-place"
      isPageWide
      help={<WorktreePlaceHelp place={place} error={error} errorId={errorId} />}
      isChanged={place.path !== null}
      onReset={() => void reset()}
    >
      <Button
        variant="secondary"
        size="sm"
        isBusy={isChanging}
        aria-describedby={error === null ? undefined : errorId}
        onClick={() => void change()}
      >
        Change
      </Button>
    </SettingRow>
  );
};
