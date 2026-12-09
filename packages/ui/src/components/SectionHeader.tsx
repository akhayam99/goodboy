import type { ReactNode } from 'react';
import { cn } from '../cn';
import { OptionalTooltip } from './OptionalTooltip';
import { SectionLabel } from './SectionLabel';

export type SectionHeaderProps = {
  readonly label: string;
  readonly icon?: ReactNode;
  readonly hint?: string;
  readonly meta?: ReactNode;
  readonly action?: ReactNode;
  readonly size?: 'eyebrow' | 'page';
  readonly headingLevel?: 2 | 3;
  readonly className?: string;
  readonly htmlFor?: string;
};

export const SectionHeader = ({
  label,
  icon,
  hint,
  meta,
  action,
  size = 'eyebrow',
  headingLevel,
  className,
  htmlFor,
}: SectionHeaderProps) => {
  if (size === 'page') {
    const title = htmlFor != null ? <label htmlFor={htmlFor}>{label}</label> : label;
    return (
      <div className={cn('flex items-center justify-between gap-default', className)}>
        <div className="flex min-w-0 items-center gap-tight">
          {icon != null ? <span className="flex shrink-0 items-center">{icon}</span> : null}
          <OptionalTooltip content={hint}>
            <h2 className="min-w-0 text-title text-foreground">{title}</h2>
          </OptionalTooltip>
          {meta ?? null}
        </div>
        {action ?? null}
      </div>
    );
  }

  const name = <SectionLabel label={label} headingLevel={headingLevel} htmlFor={htmlFor} />;
  const title =
    icon == null ? (
      name
    ) : (
      <span className="flex min-w-0 items-center gap-tight">
        <span className="flex shrink-0 items-center">{icon}</span>
        {name}
      </span>
    );
  const heading = (
    <OptionalTooltip content={hint}>
      <span className="flex min-w-0">{title}</span>
    </OptionalTooltip>
  );

  return (
    <div className={cn('flex items-center justify-between gap-default', className)}>
      {meta == null ? (
        heading
      ) : (
        <div className="flex min-w-0 items-center gap-tight">
          {heading}
          {meta}
        </div>
      )}
      {action ?? null}
    </div>
  );
};
