import { existsSync } from 'fs';
import { join } from 'path';
import { NAMES } from '../../shared/utils/names';
import { sourceText } from './sourceText';

const SRC = join(__dirname, '..', '..');
const ROOT = join(SRC, '..', '..', '..');
const WRITTEN =
  /'([^'\n]{0,80})'|"([^"\n]{0,80})"|`([^`\n$]{2,80})|>([^<>{}\n]{2,80})[<{]|^ *([A-Z][^<>{}=;:()\n]{1,80})$/gm;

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

type Params = {
  readonly path: string;
};

export const namesIn = ({ path }: Params): ReadonlySet<string> => {
  const file = join(path.startsWith('packages/') ? ROOT : SRC, path);
  const text = existsSync(file) ? sourceText({ path: file }) : '';
  const written = Array.from(text.matchAll(WRITTEN), (match) =>
    (match.slice(1).find((group) => group !== undefined) ?? '').trim().replace(/…$/, ''),
  );
  return new Set([...written, ...usedNamesOf({ names: NAMES, path: 'NAMES', text })]);
};
