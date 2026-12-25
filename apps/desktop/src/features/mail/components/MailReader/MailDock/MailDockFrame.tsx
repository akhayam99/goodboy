import { FieldError } from '@goodboy/ui';
import { useId, type ReactNode } from 'react';

type Props = {
  readonly error: string | null;
  readonly children: ReactNode;
};

export const MailDockFrame = ({ error, children }: Props) => {
  const id = useId();
  return (
    <section
      aria-label="Next step"
      className="flex min-w-0 flex-col gap-tight rounded-lg border border-border-soft bg-elevated p-default shadow-sm"
    >
      {children}
      <FieldError id={id} error={error} />
    </section>
  );
};
