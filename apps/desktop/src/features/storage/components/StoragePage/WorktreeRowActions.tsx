import type { TerminalTab } from '../../../../shared/types/terminal';
import type { StorageFolder, StorageFolderStatus } from '../../../../store/slices/storage/types';
import { ObjectOverflowMenu } from '../../../actions/components/ObjectOverflowMenu';
import type { WorktreeActionTarget } from '../../../actions/types';
import { RowPrimaryAction } from './RowPrimaryAction';
import { STORAGE_COLUMN } from './storageColumns';

type Props = {
  readonly folder: StorageFolder;
  readonly status: StorageFolderStatus;
  readonly terminals: ReadonlyArray<TerminalTab>;
  readonly target: WorktreeActionTarget;
  readonly onEditor: () => void;
  readonly onForget: () => void;
};

export const WorktreeRowActions = ({
  folder,
  status,
  terminals,
  target,
  onEditor,
  onForget,
}: Props) => (
  <span className={STORAGE_COLUMN.actions}>
    <RowPrimaryAction
      folder={folder}
      status={status}
      terminals={terminals}
      onEditor={onEditor}
      onForget={onForget}
    />
    <span data-slot="worktree-row-actions" className="row-actions flex w-7 justify-center">
      <ObjectOverflowMenu
        target={target}
        label="More actions"
        anchorKey={`worktree:${folder.path}`}
      />
    </span>
  </span>
);
