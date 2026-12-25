import { cn } from '@goodboy/ui';
import { HistoryRowPills, type HistoryRowPillState } from './HistoryRowPills';

type Props = {
  readonly title: string;
  readonly isRemoved: boolean;
  readonly isQuiet: boolean;
  readonly isTall: boolean;
  readonly pills: HistoryRowPillState;
};

const titleToneOf = ({ isRemoved, isQuiet }: Pick<Props, 'isRemoved' | 'isQuiet'>): string => {
  if (isRemoved) {
    return 'text-faint-foreground line-through decoration-danger';
  }
  return isQuiet ? 'text-muted-foreground' : 'text-foreground';
};

export const HistoryCommitTitle = ({ title, isRemoved, isQuiet, isTall, pills }: Props) => (
  <span
    className={cn('flex min-h-7 min-w-0 flex-1 items-center gap-tight', isTall && 'basis-full')}
  >
    <span className={cn('min-w-0 truncate text-ui', titleToneOf({ isRemoved, isQuiet }))}>
      {title}
    </span>
    <HistoryRowPills isHead={pills.isHead} prNumber={pills.prNumber} />
  </span>
);
