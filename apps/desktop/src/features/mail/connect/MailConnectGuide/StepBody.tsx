import type { ReactNode } from 'react';

type Props = {
  readonly children: ReactNode;
};

export const StepBody = ({ children }: Props) => (
  <div data-step-body="" className="flex min-w-0 flex-col items-start gap-tight">
    {children}
  </div>
);
