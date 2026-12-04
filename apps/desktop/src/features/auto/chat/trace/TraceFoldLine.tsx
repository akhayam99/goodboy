import { Button, TruncatedText } from '@goodboy/ui';
import { TraceBar } from './TraceBar';
import type { TraceFoldRow, TraceToggleParams } from './traceFoldTypes';
import { traceFoldWordOf } from './traceFoldWordOf';

type Props = {
  readonly row: TraceFoldRow;
  readonly onToggle: (params: TraceToggleParams) => void;
};

export const TraceFoldLine = ({ row, onToggle }: Props) => (
  <li data-trace-fold={row.key} className="flex min-w-0 items-center gap-2 pl-8 text-meta">
    <TruncatedText className="min-w-0 flex-1 truncate text-muted-foreground" tooltip={row.label}>
      {row.label}
    </TruncatedText>
    {row.isOpen ? null : <TraceBar isMini states={row.bar} label={row.label} />}
    <Button
      variant="quiet"
      size="xs"
      aria-expanded={row.isOpen}
      onClick={() => onToggle({ key: row.key })}
    >
      {traceFoldWordOf({ row })}
    </Button>
  </li>
);
