import { cn, tintClasses, type Tone } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly valueLabel: string;
  readonly pct: number | null;
  readonly tone: Tone;
  readonly metaLabel?: string;
  readonly icon?: React.ReactNode;
  readonly onClick?: () => void;
};

export const SpendBar = ({ label, valueLabel, pct, tone, metaLabel, icon, onClick }: Props) => {
  const width = pct === null ? null : `${Math.min(Math.max(pct, 0), 1) * 100}%`;
  const body = (
    <>
      <div className="flex items-center gap-2">
        <span className="flex min-w-0 items-center gap-2 truncate text-body capitalize text-foreground">
          {icon}
          {label}
        </span>
        {metaLabel !== undefined ? (
          <span className="ml-auto shrink-0 text-meta text-faint-foreground">{metaLabel}</span>
        ) : null}
        <span
          className={cn(
            'shrink-0 text-code tabular-nums text-muted-foreground',
            metaLabel === undefined && 'ml-auto',
          )}
        >
          {valueLabel}
        </span>
      </div>
      {width === null ? null : (
        <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
          <div
            className={cn('h-full rounded-full motion-safe:transition-all', tintClasses(tone).dot)}
            style={{ width }}
          />
        </div>
      )}
    </>
  );

  if (onClick === undefined) {
    return <div className="flex flex-col gap-2">{body}</div>;
  }

  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'flex flex-col gap-2 rounded-md px-2 py-2 text-left transition-colors',
        'hover:bg-hover',
      )}
    >
      {body}
    </button>
  );
};
