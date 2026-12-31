import type { ReactNode } from 'react';

type Props = {
  readonly label: string;
  readonly children: ReactNode;
};

export const LookFact = ({ label, children }: Props) => (
  <div className="flex min-w-0 flex-col">
    <dt className="text-meta text-muted-foreground">{label}</dt>
    <dd className="min-w-0 whitespace-pre-line break-words text-ui text-foreground">{children}</dd>
  </div>
);
