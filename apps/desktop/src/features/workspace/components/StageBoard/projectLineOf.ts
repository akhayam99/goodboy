import type { SessionProjectMount } from '@goodboy/types';

type Params = {
  readonly mounts: ReadonlyArray<Pick<SessionProjectMount, 'mountName'>>;
};

export const projectLineOf = ({ mounts }: Params): string => {
  const [first = '', second, ...rest] = [...new Set(mounts.map((mount) => mount.mountName))];
  if (second === undefined) {
    return first;
  }
  return rest.length === 0 ? `${first} and ${second}` : `${first} and ${rest.length + 1} more`;
};
