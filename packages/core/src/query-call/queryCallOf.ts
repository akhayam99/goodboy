import { queryProgramOf } from './queryProgramOf';

type Params = {
  readonly isWindows: boolean;
};

export const queryCallOf = ({ isWindows }: Params): string =>
  `${queryProgramOf({ isWindows }).typed} query`;
