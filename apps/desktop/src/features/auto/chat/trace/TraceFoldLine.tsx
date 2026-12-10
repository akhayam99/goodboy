import { Button, TruncatedText } from '@goodboy/ui';
import { TraceBar } from './TraceBar';
import { TraceGridRow } from './TraceGridRow';
import type { TraceFoldRow, TraceToggleParams } from './traceFoldTypes';
import { traceFoldWordOf } from './traceFoldWordOf';

type Props = {
  readonly row: TraceFoldRow;
  readonly onToggle: (params: TraceToggleParams) => void;
};

export const TraceFoldLine = ({ row, onToggle }: Props) => (
  <div data-trace-fold={row.key} className="min-w-0">
    <TraceGridRow
      isLineWide
      cells={{
        role: row.isOpen ? null : <TraceBar states={row.bar} label={row.label} />,
        line: (
          <span className="flex min-w-0 items-center gap-tight">
            <TruncatedText className="min-w-0 flex-1 text-muted-foreground" tooltip={row.label}>
              {row.label}
            </TruncatedText>
            <Button
              variant="quiet"
              size="xs"
              aria-expanded={row.isOpen}
              onClick={() => onToggle({ key: row.key })}
            >
              {traceFoldWordOf({ row })}
            </Button>
          </span>
        ),
      }}
    />
  </div>
);
