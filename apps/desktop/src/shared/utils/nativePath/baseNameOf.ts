import { pathSegmentsOf } from './pathSegmentsOf';

type Params = {
  readonly path: string;
};

export const baseNameOf = ({ path }: Params): string => pathSegmentsOf({ path }).at(-1) ?? '';
