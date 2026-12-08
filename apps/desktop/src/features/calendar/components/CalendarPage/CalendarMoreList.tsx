import { SelectableRow, StatusDot } from '@goodboy/ui';
import type { HiddenRow } from '../../hiddenRowsOf';

type Props = {
  readonly rows: ReadonlyArray<HiddenRow>;
  readonly onPick: (id: string) => void;
};

export const CalendarMoreList = ({ rows, onPick }: Props) => (
  <ul className="flex min-w-0 flex-col p-default">
    {rows.map((row) => (
      <li key={row.id} className="min-w-0">
        <SelectableRow
          selected={false}
          ariaLabel={`${row.start} ${row.title}`}
          className="min-w-0 items-center gap-tight px-2 py-1 text-meta text-foreground"
          onClick={() => onPick(row.id)}
        >
          <StatusDot tone="neutral" color={row.color} size="sm" />
          <span className="shrink-0 tabular-nums text-faint-foreground">{row.start}</span>
          <span className="min-w-0 truncate">{row.title}</span>
        </SelectableRow>
      </li>
    ))}
  </ul>
);
