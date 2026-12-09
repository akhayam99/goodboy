import type { ReactNode } from 'react';
import { cn } from '../cn';
import { SectionHeader } from './SectionHeader';

export type SectionBlockProps = {
  readonly label: string;
  readonly icon?: ReactNode;
  readonly hint?: string;
  readonly meta?: ReactNode;
  readonly action?: ReactNode;
  readonly headingLevel?: 2 | 3;
  readonly ariaLabel?: string;
  readonly className?: string;
  readonly children: ReactNode;
};

export const SectionBlock = ({
  label,
  icon,
  hint,
  meta,
  action,
  headingLevel,
  ariaLabel,
  className,
  children,
}: SectionBlockProps) => (
  <section aria-label={ariaLabel} className={cn('flex flex-col gap-tight', className)}>
    <SectionHeader
      label={label}
      icon={icon}
      hint={hint}
      meta={meta}
      action={action}
      headingLevel={headingLevel}
    />
    {children}
  </section>
);
