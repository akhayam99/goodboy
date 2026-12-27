import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import type { RowWord } from './rowWordOf';

type Props = {
  readonly word: RowWord;
  readonly children: ReactNode;
};

type TextParams = Pick<Props, 'word' | 'children'>;

const withoutWordOf = ({ word, children }: TextParams): ReactNode =>
  typeof children === 'string' && children.startsWith(`${word.text} `)
    ? children.slice(word.text.length + 1)
    : children;

export const RunAgentLine = ({ word, children }: Props) => (
  <span data-run-line="" className="flex min-w-0 items-start gap-tight text-ui">
    <span className={cn('shrink-0', word.className)}>{word.text}</span>
    {children === null ? null : (
      <span className="line-clamp-3 min-w-0 wrap-anywhere text-muted-foreground">
        {withoutWordOf({ word, children })}
      </span>
    )}
  </span>
);
