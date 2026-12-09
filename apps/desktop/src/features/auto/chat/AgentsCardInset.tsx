import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';

type Props = {
  readonly className?: string;
  readonly children: ReactNode;
};

export const AgentsCardInset = ({ className, children }: Props) => (
  <div data-card-inset="" className={cn('min-w-0 px-3', className)}>
    {children}
  </div>
);
