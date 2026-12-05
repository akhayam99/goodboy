import type { ReactNode } from 'react';

type Props = {
  readonly children: ReactNode;
};

export const PaneRowTitle = ({ children }: Props) => (
  <h1
    data-slot="pane-row-title"
    className="flex min-w-0 shrink items-center text-row text-foreground"
  >
    {children}
  </h1>
);
