import type { ResolvedArgs } from '../resolvedArgs';

type Params = {
  readonly seen: ResolvedArgs | undefined;
  readonly name: string;
};

export const seenTextOf = ({ seen, name }: Params): string | null => {
  const value = seen?.[name];
  return typeof value === 'string' ? value : null;
};
