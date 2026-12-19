import type { ReactNode } from 'react';

type Props = {
  readonly label: string;
  readonly help?: string;
  readonly htmlFor?: string;
  readonly anchor?: string;
  readonly children: ReactNode;
};

export const DetailsSection = ({ label, help, htmlFor, anchor, children }: Props) => (
  <section data-anchor={anchor} className="flex min-w-0 flex-col gap-tight">
    <div className="flex min-w-0 flex-col gap-0.5">
      <h2 className="text-meta text-muted-foreground">
        {htmlFor === undefined ? label : <label htmlFor={htmlFor}>{label}</label>}
      </h2>
      {help === undefined ? null : <p className="text-meta text-faint-foreground">{help}</p>}
    </div>
    {children}
  </section>
);
