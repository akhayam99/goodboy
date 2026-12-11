import { Button, MiniTrend, cn } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly value: string;
  readonly caption: string;
  readonly trend?: ReadonlyArray<number>;
  readonly isActive?: boolean;
  readonly onSelect?: () => void;
};

const FRAME =
  'flex min-w-0 flex-col gap-tight rounded-lg border border-border-soft bg-subtle p-default text-left';

export const SummaryCell = ({
  label,
  value,
  caption,
  trend,
  isActive = false,
  onSelect,
}: Props) => {
  const content = (
    <>
      <span className="text-meta text-faint-foreground">{label}</span>
      <span className="text-heading tabular-nums text-foreground">{value}</span>
      <span className="text-meta text-faint-foreground">{caption}</span>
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
    <Button
      variant="ghost"
      aria-pressed={isActive}
      aria-label={`Sort by ${label}`}
      className={cn(
        FRAME,
        'h-auto items-stretch justify-start whitespace-normal font-normal',
        isActive && 'border-border-strong',
      )}
      onClick={onSelect}
    >
      {content}
    </Button>
  );
};
