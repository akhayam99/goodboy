import type { ReactNode } from 'react';

type Props = {
  readonly reason: string;
  readonly children: ReactNode;
};

export const CheckRerunFailure = ({ reason, children }: Props) => (
  <div className="flex min-w-0 flex-col gap-tight">
    <p role="alert" className="text-meta text-danger">
      Couldn't run it again. {reason}
    </p>
    {children}
  </div>
);
