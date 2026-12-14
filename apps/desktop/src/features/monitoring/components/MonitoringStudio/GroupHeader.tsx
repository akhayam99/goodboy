import type { ReactNode } from 'react';
import { ChevronDown, ChevronRight } from '@goodboy/ui/icons';
import { ICON_SIZE, SelectableRow } from '@goodboy/ui';
import { formatCpu } from '../../formatCpu';
import { formatMemory } from '../../formatMemory';

type Props = {
  readonly title: string;
  readonly where: string;
  readonly cpuPercent: number;
  readonly memoryBytes: number;
  readonly diskBytes?: number | null;
  readonly isOpen: boolean;
  readonly onToggle: () => void;
  readonly menu?: ReactNode;
};

export const GroupHeader = ({
  title,
  where,
  cpuPercent,
  memoryBytes,
  diskBytes,
  isOpen,
  onToggle,
  menu,
}: Props) => {
  const Chevron = isOpen ? ChevronDown : ChevronRight;
  const totals = [
    formatCpu({ percent: cpuPercent }),
    formatMemory({ bytes: memoryBytes }),
    ...(diskBytes == null ? [] : [`${formatMemory({ bytes: diskBytes })} on disk`]),
  ];
  return (
    <div className="flex min-h-10 items-center gap-tight px-2">
      <SelectableRow
        selected={false}
        isExpanded={isOpen}
        ariaLabel={`${isOpen ? 'Collapse' : 'Expand'} ${title}`}
        className="min-w-0 flex-1 items-center gap-tight"
        onClick={onToggle}
      >
        <Chevron size={ICON_SIZE.row} aria-hidden className="shrink-0 text-faint-foreground" />
        <span className="flex min-w-0 flex-col">
          <span className="min-w-0 truncate text-ui text-foreground">{title}</span>
          <span className="min-w-0 truncate text-meta text-faint-foreground">{where}</span>
        </span>
      </SelectableRow>
      <span className="shrink-0 text-meta tabular-nums text-muted-foreground">
        {totals.join(' · ')}
      </span>
      {menu ?? <span aria-hidden className="size-6 shrink-0" />}
    </div>
  );
};
