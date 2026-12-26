import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';

type Props = {
  readonly id: string;
  readonly label: string;
  readonly isLate?: boolean;
  readonly action?: ReactNode;
  readonly children: ReactNode;
};

export const NoteSection = ({ id, label, isLate = false, action, children }: Props) => (
  <section aria-label={label} data-note-section={id} className="flex min-w-0 flex-col">
    <div className="flex h-7 items-center justify-between gap-default pr-2 pl-default">
      <h3 className={cn('text-meta', isLate ? 'text-warning' : 'text-muted-foreground')}>
        {label}
      </h3>
      {action}
    </div>
    {children}
  </section>
);
