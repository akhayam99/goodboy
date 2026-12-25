import { FOCUS_RING, ICON_SIZE, MutedCount, cn } from '@goodboy/ui';
import { ChevronRight } from '@goodboy/ui/icons';
import type { ReactNode } from 'react';

type Props = {
  readonly title: string;
  readonly count: number;
  readonly isFolded?: boolean;
  readonly onToggle?: () => void;
  readonly trailing?: ReactNode;
};

export const MailZoneHead = ({ title, count, isFolded = false, onToggle, trailing }: Props) => {
  const name = (
    <span className="flex items-center gap-tight">
      <h2 className="whitespace-nowrap text-heading text-foreground">{title}</h2>
      <MutedCount count={count} className="text-meta" />
    </span>
  );
  return (
    <div className="flex h-7 min-w-0 items-center justify-between gap-default">
      {onToggle === undefined ? (
        name
      ) : (
        <button
          type="button"
          aria-expanded={!isFolded}
          onClick={onToggle}
          className={cn(
            'group/fold flex h-7 shrink-0 items-center gap-tight rounded-md',
            FOCUS_RING,
          )}
        >
          {name}
          <ChevronRight
            size={ICON_SIZE.mark}
            aria-hidden
            className={cn(
              'text-faint-foreground',
              !isFolded &&
                'rotate-90 opacity-0 group-hover/fold:opacity-100 group-focus-visible/fold:opacity-100',
            )}
          />
        </button>
      )}
      {trailing}
    </div>
  );
};
