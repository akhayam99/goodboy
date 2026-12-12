import type { ReactNode } from 'react';

type Props = {
  readonly label: string;
  readonly role?: 'group';
  readonly dataAttributes?: Readonly<Record<`data-${string}`, string>>;
  readonly children: ReactNode;
};

export const AgentsCardFrame = ({ label, role, dataAttributes, children }: Props) => (
  <section
    role={role}
    aria-label={label}
    data-soft-card=""
    {...dataAttributes}
    className="flex min-w-0 flex-col gap-default rounded-lg border border-border-soft p-default"
  >
    {children}
  </section>
);
