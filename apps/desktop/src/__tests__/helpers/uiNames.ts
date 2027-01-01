import { join } from 'path';
import { NAMES } from '../../shared/utils/names';
import { sourceText } from './sourceText';
import { treeFiles } from './treeFiles';

const SRC = join(__dirname, '..', '..');
const PACKAGES = join(SRC, '..', '..', '..', 'packages');
const ROOTS = [SRC, join(PACKAGES, 'ui', 'src'), join(PACKAGES, 'core', 'src')];
const SKIPPED: ReadonlySet<string> = new Set([
  '__tests__',
  'MockScene',
  'guide',
  'node_modules',
  'test',
  'testing',
]);
const NAME_LISTS = /\/(settingRows|settingWords|names)\.ts$/;
const SEARCH_WORDS = /aliases|formerNames/i;
const WRITTEN =
  /'([^'\n]{2,80})'|"([^"\n]{2,80})"|`([^`\n$]{2,80})|>\s*([^<>{}\n]{2,80})\s*[<{]|^\s*([A-Z][^<>{}=;:()\n]{1,80})$/gm;

type NamesParams = {
  readonly names: object;
  readonly path: string;
  readonly text: string;
};

const usedNamesOf = ({ names, path, text }: NamesParams): ReadonlyArray<string> =>
  Object.entries(names).flatMap(([key, value]: [string, unknown]) => {
    const full = `${path}.${key}`;
    if (typeof value === 'string') {
      return new RegExp(`${full.replaceAll('.', '\\.')}\\b`).test(text) ? [value] : [];
    }
    return typeof value === 'object' && value !== null
      ? usedNamesOf({ names: value, path: full, text })
      : [];
  });

export const uiNames = (): ReadonlySet<string> => {
  const text = ROOTS.flatMap((directory) => treeFiles({ directory, skipped: SKIPPED }))
    .filter((path) => /\.tsx?$/.test(path) && !path.includes('.test.') && !NAME_LISTS.test(path))
    .flatMap((path) => sourceText({ path }).split('\n'))
    .filter((line) => !SEARCH_WORDS.test(line))
    .join('\n');
  const written = Array.from(text.matchAll(WRITTEN), (match) =>
    (match.slice(1).find((group) => group !== undefined) ?? '').trim().replace(/…$/, ''),
  );
  return new Set([...written, ...usedNamesOf({ names: NAMES, path: 'NAMES', text })]);
};
