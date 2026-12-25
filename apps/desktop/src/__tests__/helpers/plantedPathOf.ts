import { isAbsolute, join, relative } from 'path';

const REPO_ROOT = join(__dirname, '..', '..', '..', '..', '..');

type Params = {
  readonly path: string;
};

export const plantedPathOf = ({ path }: Params): string | null => {
  const planted = process.env['GOODBOY_PLANTED_SOURCES'];
  const inside = relative(REPO_ROOT, path);
  if (planted === undefined || planted === '' || inside.startsWith('..') || isAbsolute(inside)) {
    return null;
  }
  return join(planted, inside);
};
