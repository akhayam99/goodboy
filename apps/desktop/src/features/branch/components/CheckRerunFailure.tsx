import { useId, type ReactNode } from 'react';
import { FieldError } from '@goodboy/ui';

type Props = {
  readonly reason: string;
  readonly children: ReactNode;
};

export const CheckRerunFailure = ({ reason, children }: Props) => {
  const id = useId();
  return (
    <div className="flex min-w-0 flex-col gap-tight">
      <FieldError id={id} error={`Couldn't run it again. ${reason}`} />
      {children}
    </div>
  );
};
