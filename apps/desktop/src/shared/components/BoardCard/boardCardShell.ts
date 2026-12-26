import { cn, ROW_HOVER, tintClasses } from '@goodboy/ui';

export type BoardCardDensity = 'card' | 'row';

type Params = {
  readonly density: BoardCardDensity;
  readonly isSelected?: boolean;
};

const FRAME: Record<BoardCardDensity, string> = {
  card: 'relative rounded-lg border text-foreground',
  row: 'relative rounded-lg',
};

const REST: Record<BoardCardDensity, string> = {
  card: cn('border-transparent bg-subtle', ROW_HOVER),
  row: cn('text-muted-foreground hover:text-foreground', ROW_HOVER),
};

const SELECTED: Record<BoardCardDensity, string> = {
  card: cn('border-primary', tintClasses('primary').bgSoft),
  row: cn('text-foreground', tintClasses('primary').bgSoft),
};

export const boardCardShell = ({ density, isSelected = false }: Params): string =>
  cn(FRAME[density], isSelected ? SELECTED[density] : REST[density]);
