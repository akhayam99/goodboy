import { SectionLabel, SelectableRow, StatusDot } from '@goodboy/ui';
import type { CalendarRow } from '../../calendarRowsOf';

type Props = {
  readonly rows: ReadonlyArray<CalendarRow>;
  readonly onPick: (id: string) => void;
};

export const CalendarMoreList = ({ rows, onPick }: Props) => (
  <section aria-label="More at this time" className="flex min-w-0 flex-col gap-2 p-3">
    <SectionLabel label="More at this time" headingLevel={2} count={rows.length} />
    <ul className="flex min-w-0 flex-col">
      {rows.map((row) => (
        <li key={row.id} className="min-w-0">
          <SelectableRow
            selected={false}
            ariaLabel={`${row.start} ${row.title}`}
            className="min-w-0 items-center gap-2 px-2 py-1 text-meta text-foreground"
            onClick={() => onPick(row.id)}
          >
            <StatusDot tone="neutral" color={row.color} size="sm" />
            <span className="shrink-0 tabular-nums text-faint-foreground">{row.start}</span>
            <span className="min-w-0 truncate">{row.title}</span>
          </SelectableRow>
        </li>
      ))}
    </ul>
  </section>
);
