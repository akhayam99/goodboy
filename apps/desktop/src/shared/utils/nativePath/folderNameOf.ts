import { baseNameOf } from './baseNameOf';

type Params = {
  readonly path: string;
};

export const folderNameOf = ({ path }: Params): string => {
  const name = baseNameOf({ path });
  return name === '' ? path : name;
};
