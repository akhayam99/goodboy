import type { ReactNode } from 'react';
import { Reveal, SelectableRow, StatusDot, cn, type SelectableRowProps } from '@goodboy/ui';

type Props = {
  readonly id: string;
  readonly label: string;
  readonly mark: ReactNode;
  readonly title: string;
  readonly note: string | null;
  readonly line: ReactNode;
  readonly full: ReactNode;
  readonly time: string;
  readonly results: ReactNode;
  readonly tail: ReactNode;
  readonly isOpen: boolean;
  readonly isLast: boolean;
  readonly isUnread?: boolean;
  readonly menu?: SelectableRowProps['menu'];
  readonly children: ReactNode;
  readonly onToggle: () => void;
};

const LONG_TITLE_CHARS = 160;

export const WorkEntryRow = ({
  id,
  label,
  mark,
  title,
  note,
  line,
  full,
  time,
  results,
  tail,
  isOpen,
  isLast,
  isUnread = false,
  menu,
  children,
  onToggle,
}: Props) => {
  const bodyId = `work-${id}`;
  return (
    <li
      data-work-entry={id}
      data-open={isOpen}
      className={cn(
        'relative grid min-w-0 grid-cols-[28px_minmax(0,1fr)] gap-x-tight',
        !isLast &&
          'before:absolute before:top-7 before:-bottom-4 before:left-3.5 before:w-px before:bg-border',
      )}
    >
      <span
        data-work-mark=""
        aria-hidden
        className="flex h-6 w-7 shrink-0 items-center justify-center"
      >
        {mark}
      </span>
      <div className="flex min-w-0 flex-col gap-tight">
        <div className="flex min-w-0 flex-col gap-0.5">
          <SelectableRow
            selected={false}
            isExpanded={isOpen}
            ariaControls={bodyId}
            ariaLabel={isUnread ? `${label}, unread` : label}
            onClick={onToggle}
            dataAttributes={{ 'data-run-head': id }}
            {...(menu !== undefined && { menu })}
            className="group/entry flex-col gap-0.5 rounded-sm py-0.5 hover:bg-transparent"
          >
            <span className="flex min-w-0 items-baseline gap-default">
              <span
                className={cn(
                  'min-w-0 flex-1 text-body wrap-anywhere text-foreground',
                  isOpen ? 'line-clamp-6' : 'line-clamp-2',
                  title.length <= LONG_TITLE_CHARS && 'text-strong',
                )}
              >
                {title}
              </span>
              <span className="flex shrink-0 items-center gap-tight text-meta tabular-nums text-faint-foreground">
                {isUnread ? <StatusDot tone="unread" size="sm" /> : null}
                {time}
              </span>
            </span>
            {isOpen || line === null ? null : (
              <span
                data-work-line=""
                className="line-clamp-2 min-w-0 text-body wrap-anywhere text-muted-foreground group-hover/entry:text-foreground"
              >
                {line}
              </span>
            )}
          </SelectableRow>
          {isOpen && note !== null ? (
            <p data-work-note="" className="text-meta wrap-anywhere text-muted-foreground">
              {note}
            </p>
          ) : null}
          {isOpen && full !== null ? <div className="min-w-0">{full}</div> : null}
        </div>
        {results === null && tail === null ? null : (
          <div className="flex min-w-0 flex-wrap items-center justify-end gap-tight">
            {results === null ? null : (
              <div className="flex min-w-0 flex-1 flex-wrap items-center gap-tight">{results}</div>
            )}
            {tail}
          </div>
        )}
        <Reveal open={isOpen} id={bodyId} className="flex min-w-0 flex-col gap-default">
          {children}
        </Reveal>
      </div>
    </li>
  );
};
