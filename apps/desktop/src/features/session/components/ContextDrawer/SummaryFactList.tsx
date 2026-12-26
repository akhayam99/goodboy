import { cn } from '@goodboy/ui';
import { isItemLeftOut } from './isItemLeftOut';
import { SummaryLine } from './SummaryLine';

type Props = {
  readonly id: string;
  readonly label: string;
  readonly items: ReadonlyArray<string>;
  readonly leftOut: ReadonlyArray<string>;
};

export const SummaryFactList = ({ id, label, items, leftOut }: Props) => (
  <ul id={id} aria-label={label} className="flex min-w-0 flex-col gap-1">
    {items.map((item, index) => (
      <li key={`${index}-${item}`} className="flex min-w-0 items-start gap-tight">
        <span aria-hidden className="flex h-5 w-4 shrink-0 items-center">
          <span className="size-1 rounded-full bg-faint-foreground" />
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
  </ul>
);
