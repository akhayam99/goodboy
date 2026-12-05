import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';

type Props = {
  readonly width: number;
  readonly children: ReactNode;
  readonly className?: string;
};

export const TargetFrame = ({ width, children, className }: Props) => (
  <div data-shot style={{ width }} className={cn('bg-background text-foreground', className)}>
    {children}
  </div>
);
