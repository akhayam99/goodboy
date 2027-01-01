import { useState } from 'react';
import { useObjectMenuTrigger } from '../../../actions/useObjectMenuTrigger';
import { useWorktreeActionTarget } from './useWorktreeActionTarget';
import { ROW_POINTER, SelectionCheckbox, Skeleton, Tooltip, cn } from '@goodboy/ui';
import { useAppStore } from '../../../../store';
import type { TerminalTab } from '../../../../shared/types/terminal';
import {
  isSafeWithOthers,
  isStorageFolderIdle,
  storageFolderLastChange,
  storageFolderStatus,
} from '../../../../store/slices/storage/classifyStorageFolder';
import type { StorageFolder, StorageFolderStatus } from '../../../../store/slices/storage/types';
import { formatBytes } from '../../../../shared/utils/formatBytes';
import { formatAge } from '../../../../shared/utils/time/formatAge';
import { folderStatusLabel, folderWhyLine, localCommitsNote } from '../../storageCopy';
import { isPlaceAway } from '../../isPlaceAway';
import { usedByProjectLineOf } from '../../usedByProjectLineOf';
import { FolderForgetConfirm } from './FolderForgetConfirm';
import { FolderNode } from './FolderNode';
import { FolderRemoveConfirm } from './FolderRemoveConfirm';
import type { RemoveIntent } from '../../folderRemoveCopyOf';
import { STORAGE_COLUMN } from './storageColumns';
import { WorktreeRowActions } from './WorktreeRowActions';
import type { ToggleFolder } from './types';
import { folderNameOf } from '../../../../shared/utils/nativePath/folderNameOf';

type Props = {
  readonly folder: StorageFolder;
  readonly now: number;
  readonly suggestAfterDays: number;
  readonly isSelected: boolean;
  readonly isRemoving: boolean;
  readonly isMeasuring: boolean;
  readonly terminals: ReadonlyArray<TerminalTab>;
  readonly onToggle: ToggleFolder;
};

const STATUS_TONE = {
  safe: 'text-muted-foreground',
  'terminal-open': 'text-foreground',
  'in-use': 'text-muted-foreground',
  checking: 'text-faint-foreground',
  dirty: 'text-foreground',
  operation: 'text-foreground',
  unavailable: 'text-foreground',
  'not-tracked': 'text-foreground',
  writing: 'text-foreground',
} as const satisfies Record<StorageFolderStatus, string>;

export const WorktreeRow = ({
  folder,
  now,
  suggestAfterDays,
  isSelected,
  isRemoving,
  isMeasuring,
  terminals,
  onToggle,
}: Props) => {
  const [intent, setIntent] = useState<RemoveIntent | null>(null);
  const [isForgetting, setIsForgetting] = useState(false);
  const isAway = isPlaceAway({ folder });
  const usedByLine = useAppStore((state) =>
    usedByProjectLineOf({ folder, projects: state.projects }),
  );
  const status = storageFolderStatus({ folder, liveTerminals: terminals.length });
  const statusLabel = isRemoving
    ? 'Removing…'
    : folderStatusLabel({ folder, status, liveTerminals: terminals.length });
  const title = folder.branch === '' ? folderNameOf({ path: folder.path }) : folder.branch;
  const note = status === 'safe' ? localCommitsNote({ folder }) : null;
  const isRecent =
    status === 'safe' &&
    folder.origin !== 'in-use' &&
    !isStorageFolderIdle({ folder, now, suggestAfterDays });
  const lastChange = storageFolderLastChange({ folder });
  const isSelectable = isSafeWithOthers({ folder, liveTerminals: terminals.length }) && !isRemoving;
  const actions = useWorktreeActionTarget({ folder, status, onRemove: setIntent });
  const menu = useObjectMenuTrigger({
    target: actions.target,
    anchorKey: `worktree:${folder.path}`,
  });

  if (isForgetting && isAway) {
    return (
      <div
        data-testid="storage-folder-row"
        data-status={status}
        className="flex min-h-10 items-center gap-tight rounded-sm px-2 py-1"
      >
        <span className={STORAGE_COLUMN.node}>
          <FolderNode status={status} label={statusLabel} />
        </span>
        <FolderForgetConfirm folder={folder} onClose={() => setIsForgetting(false)} />
      </div>
    );
  }

  return (
    <div className="flex flex-col">
      <div
        data-testid="storage-folder-row"
        data-status={status}
        data-select-id={isSelectable ? folder.path : undefined}
        data-pointer="row"
        onContextMenu={menu.onContextMenu}
        className={cn(
          ROW_POINTER,
          'group group/row group/select-row relative flex h-10 items-center gap-tight rounded-sm px-2 text-body hover:bg-hover',
          isRemoving && 'opacity-60',
        )}
      >
        {isSelectable ? (
          <SelectionCheckbox
            checked={isSelected}
            label={`Select ${title}`}
            onToggle={(event) =>
              onToggle({ path: folder.path, isOn: !isSelected, isRange: event.shiftKey })
            }
            className="absolute left-2 top-2.5"
          />
        ) : null}
        <span
          className={cn(
            STORAGE_COLUMN.node,
            isSelectable &&
              'group-focus-within/select-row:invisible group-hover/select-row:invisible group-data-[selecting=true]/select-list:invisible',
          )}
        >
          <FolderNode status={status} label={statusLabel} />
        </span>
        <div className="flex min-w-0 flex-1 flex-col">
          <Tooltip content={folder.path}>
            <span className="truncate text-code text-foreground">{title}</span>
          </Tooltip>
          <span className="truncate text-meta text-faint-foreground">
            {usedByLine ?? folderWhyLine({ folder })}
            {note === null ? null : <span className="text-info"> · {note}</span>}
            {isRecent ? <span> · idle under {suggestAfterDays} days</span> : null}
          </span>
        </div>
        <span className={cn(STORAGE_COLUMN.size, 'text-meta tabular-nums text-foreground')}>
          {folder.sizeBytes === null && isAway ? null : folder.sizeBytes === null ? (
            <span
              role={isMeasuring ? 'status' : undefined}
              aria-label={isMeasuring ? `Measuring ${title}` : undefined}
              className="block"
            >
              <Skeleton className="ml-auto h-3 w-10" />
            </span>
          ) : (
            formatBytes({ bytes: folder.sizeBytes })
          )}
        </span>
        <span className={cn(STORAGE_COLUMN.age, 'text-meta tabular-nums text-muted-foreground')}>
          {formatAge({ from: lastChange, now })}
        </span>
        <span className={cn(STORAGE_COLUMN.status, 'text-meta', STATUS_TONE[status])}>
          {status === 'checking' ? <Skeleton className="h-3 w-16" /> : statusLabel}
        </span>
        <WorktreeRowActions
          folder={folder}
          status={status}
          terminals={terminals}
          target={actions.target}
          onEditor={actions.onEditor}
          onForget={() => setIsForgetting(true)}
        />
        <FolderRemoveConfirm folder={folder} intent={intent} onClose={() => setIntent(null)} />
      </div>
    </div>
  );
};
