import { useState, type ReactNode } from 'react';
import { Button } from '../Button';

type Props = {
  readonly hiddenCount: number;
  readonly children: ReactNode;
};

export const FoldFrame = ({ hiddenCount, children }: Props) => {
  const [isFolded, setIsFolded] = useState(true);
  return (
    <div
      data-block="fold"
      data-folded={isFolded}
      className="group/fold flex min-w-0 flex-col items-start gap-1"
    >
      {children}
      <Button
        variant="quiet"
        size="xs"
        isFlush
        aria-expanded={!isFolded}
        onClick={() => setIsFolded((wasFolded) => !wasFolded)}
      >
        {isFolded ? `Show ${hiddenCount} more` : 'Show fewer'}
      </Button>
    </div>
  );
};
