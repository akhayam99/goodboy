import type { ReactNode } from 'react';

type Props = {
  readonly title: string;
  readonly children: ReactNode;
};

export const HelpSection = ({ title, children }: Props) => (
  <section aria-label={title} className="flex flex-col gap-tight">
    <h3 className="text-chip text-muted-foreground">{title}</h3>
    <ul className="flex flex-col">{children}</ul>
  </section>
);
