import type { ReactNode } from 'react';

type Props = {
  readonly children: ReactNode;
};

export const ReplyText = ({ children }: Props) => (
  <p className="text-prose text-foreground motion-safe:animate-fade-in">{children}</p>
);
