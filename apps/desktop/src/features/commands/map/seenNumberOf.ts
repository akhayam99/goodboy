import type { ResolvedArgs } from '../resolvedArgs';

type Params = {
  readonly seen: ResolvedArgs | undefined;
  readonly name: string;
};

export const seenNumberOf = ({ seen, name }: Params): number | null => {
  const value = seen?.[name];
  return typeof value === 'number' ? value : null;
};
