import { Button, ICON_SIZE, MutedCount, cn } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { ReactNode } from 'react';

type Props = {
  readonly title: string;
  readonly count: number | null;
  readonly isFolded?: boolean;
  readonly onToggle?: () => void;
  readonly trailing?: ReactNode;
};

export const ZoneHead = ({ title, count, isFolded = false, onToggle, trailing }: Props) => {
  const name = (
    <span className="flex items-center gap-tight">
      <h2 className="whitespace-nowrap text-heading text-foreground">{title}</h2>
      {count === null ? null : <MutedCount count={count} className="text-meta" />}
    </span>
  );
  return (
    <div className="flex h-7 min-w-0 items-center justify-between gap-default">
      {onToggle === undefined ? (
        name
      ) : (
        <Button variant="ghost" isFlush aria-expanded={!isFolded} onClick={onToggle}>
          {name}
          <ChevronRight
            size={ICON_SIZE.mark}
            aria-hidden
            className={cn('text-faint-foreground', !isFolded && 'rotate-90')}
          />
        </Button>
      )}
      {trailing}
    </div>
  );
};
