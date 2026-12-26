import type { ReactNode } from 'react';

type Props = {
  readonly title: ReactNode;
  readonly meta: ReactNode;
  readonly now: ReactNode;
};

export const BoardCardLines = ({ title, meta, now }: Props) => (
  <>
    <span className="flex min-w-0 flex-col gap-1">
      {title}
      {meta}
    </span>
    {now}
  </>
);
