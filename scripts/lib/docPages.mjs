import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { posix, resolve } from 'node:path';

const UNREAD_PAGES = new Set(['CHANGELOG.md']);
const FENCE = /^\s*```/;
const MARKDOWN_LINK = /\]\(([^)#\s]*)(?:#([^)\s]*))?(?:\s+(?:"[^"]*"|'[^']*'))?\)/g;
const HTML_LINK = /\bhref="([^"#]*)(?:#([^"]*))?"/g;
const EXTERNAL_TARGET = /^[a-z][a-z0-9+.-]*:/;

export const listFiles = ({ root, patterns }) =>
  [
    ...new Set(
      execFileSync(
        'git',
        ['ls-files', '--cached', '--others', '--exclude-standard', '--', ...patterns],
        { cwd: root, maxBuffer: 1 << 28 },
      )
        .toString()
        .split('\n'),
    ),
  ].filter((path) => path !== '' && existsSync(resolve(root, path)));

export const listPages = ({ root }) =>
  listFiles({ root, patterns: ['*.md'] }).filter((path) => !UNREAD_PAGES.has(path));

export const readPages = ({ root }) =>
  new Map(listPages({ root }).map((path) => [path, readFileSync(resolve(root, path), 'utf8')]));

export const numberedLines = ({ text }) => {
  let isFenced = false;
  return text.split('\n').map((line, index) => {
    const isFence = FENCE.test(line);
    isFenced = isFence ? !isFenced : isFenced;
    return { line, number: index + 1, isFenced: isFence || isFenced };
  });
};

export const proseLines = ({ text }) => numberedLines({ text }).filter(({ isFenced }) => !isFenced);

const pageOf = ({ path, target }) =>
  target === ''
    ? path
    : posix.normalize(posix.join(posix.dirname(path), target)).replace(/\/$/, '');

export const linksOf = ({ path, text }) =>
  proseLines({ text }).flatMap(({ line, number }) =>
    [...line.matchAll(MARKDOWN_LINK), ...line.matchAll(HTML_LINK)]
      .filter(([, target]) => !EXTERNAL_TARGET.test(target))
      .map(([, target, heading]) => ({ number, target: pageOf({ path, target }), heading })),
  );
