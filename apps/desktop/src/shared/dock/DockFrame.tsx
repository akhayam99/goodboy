import { cn, FieldError } from '@goodboy/ui';
import { useId, type ReactNode } from 'react';

type Props = {
  readonly error: string | null;
  readonly className?: string;
  readonly children: ReactNode;
};

export const DockFrame = ({ error, className, children }: Props) => {
  const id = useId();
  return (
    <section
      aria-label="Next step"
      className={cn(
        'flex w-full min-w-0 max-w-150 flex-col gap-tight rounded-lg border border-border-soft bg-elevated p-default',
        className,
      )}
    >
      {children}
      <FieldError id={id} error={error} />
    </section>
  );
};
