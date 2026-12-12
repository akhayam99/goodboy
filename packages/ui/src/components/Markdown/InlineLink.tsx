import type { ReactNode } from 'react';

type Props = {
  readonly url: string;
  readonly children: ReactNode;
};

export const InlineLink = ({ url, children }: Props) => (
  <a
    href={url}
    target="_blank"
    rel="noreferrer noopener"
    className="text-primary underline-offset-2 hover:underline"
  >
    {children}
  </a>
);
