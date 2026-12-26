import { cn } from './cn';
import { TOP_BAR_CONTROL } from './topBarControl';

export const TOP_BAR_PILL = cn(
  TOP_BAR_CONTROL.height,
  TOP_BAR_CONTROL.radius,
  'flex min-w-0 items-center gap-tight border border-transparent bg-frame-field px-2 text-meta text-muted-foreground @min-chrome-labels/topbar:w-50 @min-chrome-wide/topbar:w-70',
);
