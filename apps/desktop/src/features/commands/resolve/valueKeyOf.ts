import type { ResolvedValue } from '../resolvedArgs';

type Params = {
  readonly value: ResolvedValue;
};

export const valueKeyOf = ({ value }: Params): string =>
  typeof value === 'object' ? `${value.repo}#${value.number}` : String(value);
