import type { ReactNode } from 'react';

type Props = {
  readonly error: string | null;
  readonly children: ReactNode;
};

export const MailDockFrame = ({ error, children }: Props) => (
  <section
    aria-label="Next step"
    className="flex min-w-0 flex-col gap-tight rounded-lg border border-border-soft bg-elevated p-default shadow-sm"
  >
    {children}
    {error === null ? null : (
      <p role="alert" className="text-meta text-danger">
        {error}
      </p>
    )}
  </section>
);
