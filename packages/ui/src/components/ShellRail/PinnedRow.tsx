import type { ReactNode } from 'react';
import { cn } from '../../cn';
import { SelectableRow } from '../SelectableRow';
import { StatusMark } from '../StatusMark';
import type { StatusMarkSpec } from '../StatusMark/statusMarkSpec';

type Props = {
  readonly id: string;
  readonly title: ReactNode;
  readonly mark: StatusMarkSpec;
  readonly markLabel?: string;
  readonly tooltip?: string;
  readonly isCurrent?: boolean;
  readonly isGuest?: boolean;
  readonly onSelect: () => void;
};

export const PinnedRow = ({
  id,
  title,
  mark,
  markLabel,
  tooltip,
  isCurrent = false,
  isGuest = false,
  onSelect,
}: Props) => (
  <SelectableRow
    selected={isCurrent}
    ariaCurrent={isCurrent ? 'true' : undefined}
    title={tooltip}
    tooltipSide="right"
    dataAttributes={{
      'data-shell-rail-item': id,
      'data-pinned-row': isGuest ? 'guest' : 'pinned',
    }}
    onClick={onSelect}
    className={cn('h-8 shrink-0 items-center gap-tight px-2 text-ui', isGuest && 'italic')}
  >
    <StatusMark mark={mark} {...(markLabel !== undefined && { label: markLabel })} />
    <span className="min-w-0 flex-1 truncate">{title}</span>
  </SelectableRow>
);
