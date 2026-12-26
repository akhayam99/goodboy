import { useEffect, useRef } from 'react';
import { InteractiveRow, cn } from '@goodboy/ui';

type Props = {
  readonly text: string;
  readonly isDone: boolean;
  readonly shouldFocus: boolean;
  readonly onOpen: () => void;
};

export const CaptureLineText = ({ text, isDone, shouldFocus, onOpen }: Props) => {
  const frameRef = useRef<HTMLDivElement>(null);
  const shouldFocusAtStart = useRef(shouldFocus);
  useEffect(() => {
    if (shouldFocusAtStart.current) {
      frameRef.current?.querySelector('button')?.focus({ preventScroll: true });
    }
  }, []);
  return (
    <div ref={frameRef} className="min-w-0 flex-1">
      <InteractiveRow
        label={`Open ${text}`}
        isSelected={false}
        onOpen={onOpen}
        dataAttributes={{ 'data-capture-line-text': '' }}
        className="flex min-w-0 items-center py-0.5"
      >
        <span
          className={cn(
            'min-w-0 flex-1 truncate text-ui',
            isDone ? 'text-faint-foreground line-through' : 'text-foreground',
          )}
        >
          {text}
        </span>
      </InteractiveRow>
    </div>
  );
};
