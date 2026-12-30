import { readdirSync, readFileSync, statSync } from 'fs';
import { join, relative, sep } from 'path';

const DESKTOP_SRC = join(__dirname, '..', '..', '..');
const SKIPPED_DIRECTORIES: ReadonlySet<string> = new Set(['__tests__', 'testing', 'MockScene']);

type ProductText = Readonly<{ path: string; text: string }>;

type WalkParams = {
  readonly directory: string;
};

const walk = ({ directory }: WalkParams): ReadonlyArray<string> =>
  readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk({ directory: full }) : [full];
  });

export const productTexts = (): ReadonlyArray<ProductText> =>
  walk({ directory: DESKTOP_SRC })
    .filter((full) => /\.tsx?$/.test(full) && !/\.(?:test|stories)\.tsx?$/.test(full))
    .map((full) => ({
      path: relative(DESKTOP_SRC, full).split(sep).join('/'),
      text: readFileSync(full, 'utf8'),
    }));
