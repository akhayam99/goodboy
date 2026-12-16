import { cn } from './cn';
import { TOP_BAR_CONTROL } from './topBarControl';

export const TOP_BAR_PILL = cn(
  TOP_BAR_CONTROL.height,
  TOP_BAR_CONTROL.radius,
  'material-raised flex min-w-0 items-center gap-1 border border-border-soft bg-subtle px-2 in-data-[material=glass]:border-transparent in-data-[material=glass]:bg-(--material-raised-fill) text-chip text-faint-foreground @min-chrome-labels/topbar:w-50 @min-chrome-wide/topbar:w-70',
);
