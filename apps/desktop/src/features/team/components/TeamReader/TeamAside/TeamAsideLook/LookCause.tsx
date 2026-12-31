import { Button, cn } from '@goodboy/ui';
import { useRef, useState } from 'react';
import { useIsOverflowing } from '../../../../../../shared/hooks/useIsOverflowing';

type Props = { readonly text: string };

export const LookCause = ({ text }: Props) => {
  const bodyRef = useRef<HTMLHeadingElement>(null);
  const [isExpanded, setIsExpanded] = useState(false);
  const isLong = useIsOverflowing({ bodyRef, text, isExpanded });
  return (
    <div className="flex min-w-0 flex-col items-start">
      <h3
        ref={bodyRef}
        className={cn(
          'min-w-0 max-w-full whitespace-pre-line break-words text-heading text-foreground',
          !isExpanded && 'line-clamp-3',
        )}
      >
        {text}
      </h3>
      {isLong ? (
        <Button
          size="sm"
          variant="quiet"
          isFlush
          aria-expanded={isExpanded}
          onClick={() => setIsExpanded((wasExpanded) => !wasExpanded)}
        >
          {isExpanded ? 'Show less' : 'Show more'}
        </Button>
      ) : null}
    </div>
  );
};
