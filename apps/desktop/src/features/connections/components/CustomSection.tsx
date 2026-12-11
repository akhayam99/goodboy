import type { ReactNode } from 'react';
import { SectionHeader } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly description: string;
  readonly children: ReactNode;
};

export const CustomSection = ({ label, description, children }: Props) => (
  <section aria-label={label} className="flex flex-col gap-tight">
    <div className="flex flex-col">
      <SectionHeader label={label} headingLevel={2} />
      <p className="text-meta text-faint-foreground">{description}</p>
    </div>
    {children}
  </section>
);
