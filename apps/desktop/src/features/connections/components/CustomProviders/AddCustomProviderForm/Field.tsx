import type { ReactNode } from 'react';

type Props = {
  readonly label: string;
  readonly help: string;
  readonly children: ReactNode;
};

export const Field = ({ label, help, children }: Props) => (
  <label className="flex flex-col gap-1">
    <span className="text-row text-foreground">{label}</span>
    {children}
    <span className="text-meta text-faint-foreground">{help}</span>
  </label>
);
