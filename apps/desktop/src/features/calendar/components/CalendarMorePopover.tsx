import { SelectableRow, StatusDot } from '@goodboy/ui';
import type { MoreList } from '../moreRowsOf';
import { computerWord } from '../../../shared/platform/computerWord';

type Props = {
  readonly list: MoreList | null;
  readonly onPick: (key: string) => void;
};

export const CalendarMorePopover = ({ list, onPick }: Props) => {
  if (list === null) {
    return (
      <p role="status" className="p-default text-meta text-muted-foreground">
        These events aren&apos;t on screen any more.
      </p>
    );
  }
  return (
    <div data-calendar-more="" className="flex min-w-0 flex-col gap-tight p-default">
      <div className="flex min-w-0 flex-col">
        <h3 className="text-heading text-foreground">{list.title}</h3>
        <p className="text-meta text-muted-foreground">{list.summary}</p>
      </div>
      <ul className="flex min-w-0 flex-col">
        {list.rows.map((row) => (
          <li key={row.key} className="min-w-0">
            <SelectableRow
              selected={false}
              ariaLabel={`${row.timeLabel} ${row.title}`}
              className="min-h-12 min-w-0 items-center gap-default px-2 py-1 text-foreground"
              onClick={() => onPick(row.key)}
            >
              <StatusDot tone="neutral" color={row.color} size="sm" />
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="truncate text-body">{row.title}</span>
                <span className="truncate text-meta tabular-nums text-faint-foreground">
                  {[
                    row.timeLabel,
                    row.durationLabel,
                    row.isListened ? `heard on this ${computerWord()}` : null,
                  ]
                    .filter((part) => part !== null)
                    .join(', ')}
                </span>
              </span>
            </SelectableRow>
          </li>
        ))}
      </ul>
    </div>
  );
};
