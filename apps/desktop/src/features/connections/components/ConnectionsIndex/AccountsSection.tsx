import type { ReactNode } from 'react';
import { SectionHeader } from '@goodboy/ui';

type Props = {
  readonly id: 'agents' | 'tools' | 'calendars' | 'mail' | 'assistant';
  readonly label: string;
  readonly place?: string;
  readonly action?: ReactNode;
  readonly rows: ReactNode;
  readonly children?: ReactNode;
};

export const AccountsSection = ({ id, label, place, action, rows, children }: Props) => (
  <section
    aria-label={label}
    data-connections-group={id}
    className="@container flex min-w-0 flex-col gap-tight"
  >
    <SectionHeader
      label={label}
      headingLevel={2}
      meta={
        place === undefined ? undefined : (
          <span className="text-meta text-faint-foreground">{place}</span>
        )
      }
      action={action}
    />
    {rows === null ? null : (
      <ul className="relative -left-2 flex w-[calc(100%+1rem)] min-w-0 flex-col">{rows}</ul>
    )}
    {children}
  </section>
);
