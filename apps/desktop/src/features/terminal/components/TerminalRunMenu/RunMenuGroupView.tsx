import type { MouseEvent } from 'react';
import { ChevronDown, ChevronRight } from '@goodboy/ui/icons';
import { Button, ICON_SIZE } from '@goodboy/ui';
import type { RunMenuGroup, RunMenuRow as Row } from '../../runMenuGroupsOf';
import { RunMenuRow } from './RunMenuRow';

type RowParams = {
  readonly row: Row;
};

type PortParams = RowParams & {
  readonly event: MouseEvent<HTMLElement>;
};

type Props = {
  readonly group: RunMenuGroup;
  readonly isCollapsed: boolean;
  readonly selectedKey: string | undefined;
  readonly onToggle: () => void;
  readonly onSelect: (params: RowParams) => void;
  readonly onActivate: (params: RowParams) => void;
  readonly onRun: (params: RowParams) => void;
  readonly onStop: (params: RowParams) => void;
  readonly onPin: (params: RowParams) => void;
  readonly onEdit: (params: RowParams) => void;
  readonly onDelete: (params: RowParams) => void;
  readonly onOpenPort: (params: PortParams) => void;
};

export const RunMenuGroupView = ({
  group,
  isCollapsed,
  selectedKey,
  onToggle,
  onSelect,
  onActivate,
  onRun,
  onStop,
  onPin,
  onEdit,
  onDelete,
  onOpenPort,
}: Props) => {
  const Chevron = isCollapsed ? ChevronRight : ChevronDown;
  return (
    <div role="group" aria-label={group.label} className="flex flex-col">
      <Button
        variant="ghost"
        size="xs"
        aria-expanded={!isCollapsed}
        onClick={onToggle}
        className="justify-between text-muted-foreground"
      >
        <span className="flex min-w-0 items-center gap-tight">
          <Chevron size={ICON_SIZE.row} aria-hidden />
          <span className="truncate">{group.label}</span>
        </span>
        <span className="tabular-nums">{group.rows.length}</span>
      </Button>
      {isCollapsed
        ? null
        : group.rows.map((row) => (
            <RunMenuRow
              key={row.script.key}
              row={row}
              isSelected={row.script.key === selectedKey}
              onSelect={() => onSelect({ row })}
              onActivate={() => onActivate({ row })}
              onRun={() => onRun({ row })}
              onStop={() => onStop({ row })}
              onPin={() => onPin({ row })}
              onEdit={() => onEdit({ row })}
              onDelete={() => onDelete({ row })}
              onOpenPort={(event) => onOpenPort({ row, event })}
            />
          ))}
    </div>
  );
};
