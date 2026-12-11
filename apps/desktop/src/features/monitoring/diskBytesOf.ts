import type { DiskParams } from './sessionGroupsOf';
type Params = {
  readonly paths: ReadonlyArray<string>;
  readonly diskOf: (params: DiskParams) => number | null;
};

export const diskBytesOf = ({ paths, diskOf }: Params): number | null => {
  const known = [...new Set(paths)].flatMap((path) => {
    const bytes = diskOf({ path });
    return bytes === null ? [] : [bytes];
  });
  return known.length === 0 ? null : known.reduce((sum, bytes) => sum + bytes, 0);
};
