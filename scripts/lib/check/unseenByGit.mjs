import { globSync } from 'node:fs';
import { gitOut } from './gitOut.mjs';

const SOURCES = '{apps/*/{src,e2e,src-tauri/src},packages/*/src,website/src,scripts}';
const CODE = /\.(?:tsx?|[cm]?js|jsx|json|css|rs|sql)$/;
const FLAGGED = /^(?:[a-z]|S) /;

const linesOf = ({ root, args }) =>
  gitOut({ root, args })
    .split('\0')
    .filter((line) => line !== '');

export const unseenByGit = ({ root }) => {
  const flagged = linesOf({ root, args: ['ls-files', '-v', '-z'] })
    .filter((line) => FLAGGED.test(line))
    .map((line) => line.slice(2));
  const folders = globSync(SOURCES, { cwd: root });
  const ignored =
    folders.length === 0
      ? []
      : linesOf({
          root,
          args: [
            ...['ls-files', '--others', '--ignored', '--exclude-standard', '-z', '--'],
            ...folders,
          ],
        }).filter((path) => CODE.test(path));
  return [...new Set([...flagged, ...ignored])].sort();
};
