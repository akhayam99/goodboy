import { readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { deadHeadingLines, deadMessageLines } from './lib/docHeadings.mjs';
import { missingHeaderLines } from './lib/docHeader.mjs';
import { listFiles, readPages } from './lib/docPages.mjs';
import { unreachedLines } from './lib/docReach.mjs';

const ROOT_DIRECTORY =
  process.env.DOC_REFS_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), '..');
const MESSAGE_SOURCES = [
  'scripts/rules/*.mjs',
  'apps/desktop/src/__tests__/*.ts',
  'apps/desktop/src/__tests__/*.tsx',
];

const readSources = ({ root }) =>
  new Map(
    listFiles({ root, patterns: MESSAGE_SOURCES }).map((path) => [
      path,
      readFileSync(resolve(root, path), 'utf8'),
    ]),
  );

export const pageProblems = ({ root }) => {
  const pages = readPages({ root });
  return {
    count: pages.size,
    lines: [
      ...deadHeadingLines({ pages }),
      ...deadMessageLines({ pages, sources: readSources({ root }) }),
      ...missingHeaderLines({ pages }),
      ...unreachedLines({ pages }),
    ],
  };
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { count, lines } = pageProblems({ root: ROOT_DIRECTORY });
  if (lines.length > 0) {
    console.error(`Doc pages to fix, the rules are in docs/writing.md:\n${lines.join('\n')}`);
    process.exitCode = 1;
  } else {
    console.log(`Doc pages OK: ${count} pages`);
  }
}
