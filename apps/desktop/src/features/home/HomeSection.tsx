import type { ReactNode } from 'react';
import { SectionLabel } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly action?: ReactNode;
  readonly children: ReactNode;
};

export const HomeSection = ({ label, action = null, children }: Props) => (
  <section aria-label={label} className="flex min-w-0 flex-col gap-1">
    <span className="flex h-7 min-w-0 items-center justify-between gap-tight">
      <SectionLabel label={label} headingLevel={2} />
      {action}
    </span>
    {children}
  </section>
);
