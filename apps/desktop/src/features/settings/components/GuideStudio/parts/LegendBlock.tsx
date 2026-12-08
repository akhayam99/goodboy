import type { ReactNode } from 'react';

type Props = {
  readonly title: string;
  readonly children: ReactNode;
};

export const LegendBlock = ({ title, children }: Props) => (
  <section aria-label={title} className="flex flex-col gap-tight">
    <h3 className="text-ui text-foreground">{title}</h3>
    {children}
  </section>
);
