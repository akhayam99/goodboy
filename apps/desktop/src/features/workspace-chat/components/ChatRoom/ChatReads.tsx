import { useState } from 'react';
import { BookOpen, ChevronRight } from '@goodboy/ui/icons';
import { cn, ICON_SIZE, FOCUS_RING, Reveal } from '@goodboy/ui';

import { pluralize } from '../../../../shared/utils/pluralize';

type Props = {
  readonly reads: ReadonlyArray<string>;
};

export const ChatReads = ({ reads }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  if (reads.length === 0) {
    return null;
  }
  return (
    <div className="flex flex-col items-start gap-1">
      <button
        type="button"
        aria-expanded={isOpen}
        onClick={() => setIsOpen((current) => !current)}
        className={cn(
          '-ml-1 flex items-center gap-1 rounded-sm px-1 text-chip text-faint-foreground motion-safe:transition-colors hover:bg-hover hover:text-muted-foreground',
          FOCUS_RING,
        )}
      >
        <BookOpen size={ICON_SIZE.row} aria-hidden />
        {`Read ${pluralize(reads.length, 'file')}`}
        <ChevronRight
          size={ICON_SIZE.row}
          aria-hidden
          className={cn('motion-safe:transition-transform', isOpen && 'rotate-90')}
        />
      </button>
      <div className="w-full min-w-0 empty:hidden">
        <Reveal open={isOpen}>
          <ul
            aria-label="Files read"
            className="flex w-full flex-col rounded-lg bg-subtle px-3 py-2 text-code text-faint-foreground"
          >
            {reads.map((path) => (
              <li key={path} className="truncate">
                {path}
              </li>
            ))}
          </ul>
        </Reveal>
      </div>
    </div>
  );
};
