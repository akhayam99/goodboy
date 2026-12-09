import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';

type Props = {
  readonly className?: string;
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
  readonly children: ReactNode;
};

export const AgentsCardMarkCell = ({ className, dataAttributes, children }: Props) => (
  <span
    data-card-mark-cell=""
    {...dataAttributes}
    className={cn('inline-flex size-4 shrink-0 items-center justify-center', className)}
  >
    {children}
  </span>
);
