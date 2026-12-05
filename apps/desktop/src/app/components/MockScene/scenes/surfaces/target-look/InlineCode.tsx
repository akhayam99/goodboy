import type { ReactNode } from 'react';

type Props = {
  readonly children: ReactNode;
};

export const InlineCode = ({ children }: Props) => (
  <code className="rounded-sm bg-muted px-1 font-mono text-code text-foreground">{children}</code>
);
