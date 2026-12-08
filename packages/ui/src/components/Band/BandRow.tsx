import type { ReactNode } from 'react';
import { cn } from '../../cn';

type Props = {
  readonly children: ReactNode;
  readonly isInteractive?: boolean;
  readonly className?: string;
};

export const BAND_ROW_CLASS =
  'relative isolate flex min-h-9 items-center gap-2 px-0 py-2 before:absolute before:-inset-x-3 before:inset-y-0 before:-z-10 before:rounded-sm';

export const BandRow = ({ children, isInteractive = false, className }: Props) => (
  <div
    className={cn(
      BAND_ROW_CLASS,
      isInteractive && 'before:motion-safe:transition-colors hover:before:bg-hover',
      className,
    )}
  >
    {children}
  </div>
);
