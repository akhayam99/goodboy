import { useState } from 'react';
import { Button, cn } from '@goodboy/ui';

type Props = {
  readonly text: string;
};

export const GoalLine = ({ text }: Props) => {
  const [isOpen, setIsOpen] = useState(false);
  return (
    <Button
      variant="quiet"
      size="sm"
      data-overview-goal=""
      aria-expanded={isOpen}
      onClick={() => setIsOpen((wasOpen) => !wasOpen)}
      className="h-auto w-full min-w-0 items-baseline justify-start gap-tight whitespace-normal px-0 text-left text-ui font-normal hover:bg-transparent"
    >
      <span className="shrink-0 text-meta text-faint-foreground">Goal</span>
      <span className={cn('min-w-0', isOpen ? 'break-words' : 'truncate')}>{text}</span>
    </Button>
  );
};
