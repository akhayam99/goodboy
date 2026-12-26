import type { ReactNode } from 'react';

type Props = {
  readonly name: string;
  readonly children: ReactNode;
};

export const PageSentence = ({ name, children }: Props) => (
  <h1 data-page-sentence="" className="min-w-0 text-display text-muted-foreground">
    <span className="sr-only">{`${name}. `}</span>
    {children}
  </h1>
);
