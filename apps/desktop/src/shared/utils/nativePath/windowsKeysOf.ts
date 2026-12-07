import { pathSegmentsOf } from './pathSegmentsOf';

type Params = {
  readonly path: string;
};

export const windowsKeysOf = ({ path }: Params): ReadonlyArray<string> =>
  pathSegmentsOf({ path }).map((segment) => segment.toLowerCase());
