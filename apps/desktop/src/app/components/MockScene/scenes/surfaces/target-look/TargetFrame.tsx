import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';
import { TARGET_FRAME_CLASS, TARGET_TYPE_CSS } from './targetType';

type Props = {
  readonly width: number;
  readonly children: ReactNode;
  readonly className?: string;
};

export const TargetFrame = ({ width, children, className }: Props) => (
  <div
    data-shot
    style={{ width }}
    className={cn(TARGET_FRAME_CLASS, 'bg-background text-foreground', className)}
  >
    <style>{TARGET_TYPE_CSS}</style>
    {children}
  </div>
);
