import { useState } from 'react';
import { cn, ICON_SIZE, STRIPED_BLOCK_LIST, STRIPED_MIN_ROWS } from '@goodboy/ui';
import { ChevronRight, Unplug } from '@goodboy/ui/icons';
import { useAppStore } from '../../../../store';
import { CONCEPT_ICONS } from '../../../../shared/components/conceptIcons';
import { pluralize } from '../../../../shared/utils/pluralize';
import type { TerminalTab } from '../../../../shared/types/terminal';
import type { StorageFolderTerminals } from '../../../../store/slices/storage/types';
import type { StorageFolderGroup } from '../../groupStorageFolders';
import { WorktreeRow } from './WorktreeRow';
import type { ToggleFolder } from './types';
import { useHomeFolder } from '../../../../shared/hooks/useHomeFolder';

const VISIBLE_ROWS = 4;

const NO_TERMINALS: ReadonlyArray<TerminalTab> = [];

type Props = {
  readonly group: StorageFolderGroup;
  readonly now: number;
  readonly suggestAfterDays: number;
  readonly selected: ReadonlySet<string>;
  readonly terminals: StorageFolderTerminals;
  readonly onToggle: ToggleFolder;
};

const RepoIcon = CONCEPT_ICONS.projectRepo;

export const WorktreeGroup = ({
  group,
  now,
  suggestAfterDays,
  selected,
  terminals,
  onToggle,
}: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  const home = useHomeFolder();
  const removing = useAppStore((state) => state.storageRemovingPaths);
  const measuringPath = useAppStore((state) => state.storageMeasuringPath);
  const visible = isOpen ? group.folders : group.folders.slice(0, VISIBLE_ROWS);
  const hidden = group.folders.length - visible.length;
  return (
    <div role="group" aria-label={group.root.projectName} className="flex flex-col">
      <div className="flex h-8 items-center gap-2 px-2 text-meta font-semibold text-foreground">
        <RepoIcon size={ICON_SIZE.row} aria-hidden className="text-muted-foreground" />
        <span className="truncate">{group.root.projectName}</span>
        {group.root.workspaceName === null ? null : (
          <span className="truncate font-normal text-faint-foreground">
            {group.root.workspaceName}
          </span>
        )}
        {group.root.isDisconnected ? (
          <span className="inline-flex h-4.5 items-center gap-1 rounded-sm bg-muted px-2 text-chip font-medium text-muted-foreground">
            <Unplug size={ICON_SIZE.mark} aria-hidden />
            Disconnected
          </span>
        ) : null}
        <span className="ml-auto shrink-0 text-meta font-normal tabular-nums text-muted-foreground">
          {pluralize(group.folders.length, 'folder')}
        </span>
      </div>
      <div
        className={cn('flex flex-col', visible.length >= STRIPED_MIN_ROWS && STRIPED_BLOCK_LIST)}
      >
        {visible.map((folder) => (
          <WorktreeRow
            key={folder.path}
            folder={folder}
            home={home}
            now={now}
            suggestAfterDays={suggestAfterDays}
            isSelected={selected.has(folder.path)}
            isRemoving={removing[folder.path] === true}
            isMeasuring={measuringPath === folder.path}
            terminals={terminals.get(folder.path) ?? NO_TERMINALS}
            onToggle={onToggle}
          />
        ))}
      </div>
      {hidden > 0 ? (
        <button
          type="button"
          onClick={() => setIsOpen(true)}
          className="flex h-8 items-center gap-2 rounded-md px-2 text-left text-meta text-muted-foreground hover:bg-hover"
        >
          <ChevronRight size={ICON_SIZE.row} aria-hidden />
          Show {hidden} more in {group.root.projectName}
        </button>
      ) : null}
    </div>
  );
};
