import { FOCUS_RING, MiniTrend, cn } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly value: string;
  readonly trend?: ReadonlyArray<number>;
  readonly isActive?: boolean;
  readonly onSelect?: () => void;
};

const FRAME =
  'flex min-w-0 flex-col gap-tight rounded-lg border border-border-soft bg-subtle p-default text-left';

export const SummaryCell = ({ label, value, trend, isActive = false, onSelect }: Props) => {
  const content = (
    <>
      <span className="text-meta text-faint-foreground">{label}</span>
      <span className="text-heading tabular-nums text-foreground">{value}</span>
      {trend === undefined ? null : <MiniTrend values={trend} ariaLabel={`${label} trend`} />}
    </>
  );
  if (onSelect === undefined) {
    return (
      <div role="group" aria-label={label} className={FRAME}>
        {content}
      </div>
    );
  }
  return (
    <button
      type="button"
      aria-pressed={isActive}
      aria-label={`Sort by ${label}`}
      className={cn(FRAME, FOCUS_RING, isActive && 'border-border-strong')}
      onClick={onSelect}
    >
      {content}
    </button>
  );
};
