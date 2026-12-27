import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { RowWord } from './rowWordOf';

type Props = {
  readonly word: RowWord;
  readonly children: ReactNode;
};

export const RunAgentLine = ({ word, children }: Props) => (
  <span data-run-line="" className="flex min-w-0 items-start gap-tight text-ui">
    <span className={cn('shrink-0', word.className)}>{word.text}</span>
    {children === null ? null : (
      <span className="line-clamp-3 min-w-0 wrap-anywhere text-muted-foreground">{children}</span>
    )}
  </span>
);
