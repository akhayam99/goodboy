import type { ReactNode } from 'react';

type Props = {
  readonly children: ReactNode;
};

export const OverviewSentence = ({ children }: Props) => (
  <p className="text-body text-muted-foreground">{children}</p>
);
