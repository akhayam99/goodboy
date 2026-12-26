import type { ReactNode } from 'react';
import { cn } from '@goodboy/ui';

type Props = {
  readonly label: string;
  readonly aside: ReactNode;
  readonly children: ReactNode;
};

export const HomeBlock = ({ label, aside, children }: Props) => (
  <section
    aria-label={label}
    data-home-block=""
    className={cn(
      'grid min-w-0 gap-section rounded-frame bg-subtle p-section',
      aside !== null && '@3xl:grid-cols-[minmax(0,5fr)_minmax(0,3fr)]',
    )}
  >
    <div className="min-w-0">{children}</div>
    {aside === null ? null : <div className="min-w-0">{aside}</div>}
  </section>
);
