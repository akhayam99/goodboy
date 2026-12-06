import { isValidElement, type ReactNode } from 'react';

type Params = {
  readonly nodes: ReadonlyArray<ReactNode>;
};

export const turnKeyOf = ({ nodes }: Params): string | null => {
  const first = nodes[0];
  return isValidElement(first) && first.key !== null ? first.key : null;
};
