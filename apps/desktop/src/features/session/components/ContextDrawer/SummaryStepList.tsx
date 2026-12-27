import { cn } from '@goodboy/ui';
import { isItemLeftOut } from './isItemLeftOut';
import { SummaryLine } from './SummaryLine';

type Props = {
  readonly id: string;
  readonly label: string;
  readonly items: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

export const SummaryStepList = ({ id, label, items, leftOut }: Props) => (
  <ol id={id} aria-label={label} className="flex min-w-0 flex-col gap-1">
    {items.map((item, index) => (
      <li
        key={`${index}-${item}`}
        data-summary-step={index === 0 ? 'first' : undefined}
        className="flex min-w-0 items-baseline gap-tight"
      >
        <span aria-hidden className="w-4 shrink-0 text-meta tabular-nums text-faint-foreground">
          {index + 1}
        </span>
        <SummaryLine
          item={item}
          className={cn(
            'text-body',
            isItemLeftOut({ item, leftOut }) ? 'text-muted-foreground' : 'text-foreground',
          )}
        />
      </li>
    ))}
  </ol>
);
