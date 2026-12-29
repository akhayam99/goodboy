import { isWindows } from '../platform/isWindows';

type Params = {
  readonly first: string;
  readonly next: string;
};

export const commandThen = ({ first, next }: Params): string =>
  isWindows() ? `${first}; if ($?) { ${next} }` : `${first} && ${next}`;
