import { execFileSync } from 'node:child_process';
import { existsSync, globSync, readFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { isKnownTestPath, isTestPath, pathEndingsOf, unknownScriptsOf } from './lib/docNames.mjs';
import { listPages, numberedLines } from './lib/docPages.mjs';

const ROOT_DIRECTORY =
  process.env.DOC_REFS_ROOT ?? resolve(dirname(fileURLToPath(import.meta.url)), '..');
const SOURCE_PATHSPEC = [':!*.md', ':!scripts/check-doc-refs.mjs'];
const PATH_ANCHOR = /^(apps|packages|docs|website|scripts|packaging|\.github)\//;
const PATH_PLACEHOLDER = /[<>{}$]/;
const GLOB_MARK = /\*/;
const LINE_SUFFIX = /:\d+(-\d+)?$/;
const FILE_NAME = /^(?:[A-Za-z0-9_.@-]+\/)*([A-Za-z0-9_@-][A-Za-z0-9_.@-]*\.(?:tsx?|mjs|rs|md))$/;
const FILE_PLACEHOLDER = /(?:^|[/])(name|foo|Name|useFoo|useName|mNNN-kebab-name)[./]/;
const IDENTIFIER =
  /^([a-z]+[A-Z][A-Za-z0-9]*|[A-Z][a-z0-9]+[A-Z][A-Za-z0-9]*|[A-Z][A-Z0-9]*_[A-Z0-9_]+)$/;
const EXTERNAL_TARGET = /^[a-z][a-z0-9+.-]*:/;
const ALLOWLIST_REASON_BY_REF = new Map([
  ['PascalCase', { kind: 'vocabulary', reason: 'naming convention name' }],
  ['SCREAMING_SNAKE_CASE', { kind: 'vocabulary', reason: 'naming convention name' }],
  ['UpsertSessionParams', { kind: 'vocabulary', reason: 'illustrative params type' }],
  ['defaultProps', { kind: 'vocabulary', reason: 'react api named as forbidden' }],
  ['source.md', { kind: 'vocabulary', reason: 'file a created artifact holds at run time' }],
  ['PROTOCOL.md', { kind: 'vocabulary', reason: 'wire contract kept in the mobile repository' }],
  ['AgentCard.tsx', { kind: 'vocabulary', reason: 'file name an example says to remove' }],
  ['mNNNName', { kind: 'vocabulary', reason: 'migration name placeholder' }],
  [
    'dangerousDisableAssetCspModification',
    { kind: 'vocabulary', reason: 'tauri config key named as forbidden' },
  ],
]);

for (const [ref, entry] of ALLOWLIST_REASON_BY_REF) {
  if (ref.length === 0 || entry.reason.trim().length === 0) {
    throw new Error('Every allowlisted doc reference needs a name and reason');
  }
  if (entry.kind !== 'vocabulary' && entry.kind !== 'stale') {
    throw new Error(`Allowlisted doc reference ${ref} needs kind vocabulary or stale`);
  }
}

const git = ({ args }) =>
  execFileSync('git', args, { cwd: ROOT_DIRECTORY, maxBuffer: 1 << 28 }).toString();

const isGitIgnoredPath = ({ path }) => {
  try {
    execFileSync('git', ['check-ignore', '-q', '--no-index', path], { cwd: ROOT_DIRECTORY });
    return true;
  } catch {
    return false;
  }
};

const isKnownPath = ({ path }) =>
  existsSync(resolve(ROOT_DIRECTORY, path)) || isGitIgnoredPath({ path });

const isLiveGlob = ({ pattern }) =>
  globSync(pattern, { cwd: ROOT_DIRECTORY }).length > 0 || isGitIgnoredPath({ path: pattern });

const listTrackedFiles = () => git({ args: ['ls-files'] }).split('\n');

const readPackages = ({ files }) =>
  files
    .filter((path) => path === 'package.json' || path.endsWith('/package.json'))
    .filter((path) => existsSync(resolve(ROOT_DIRECTORY, path)))
    .map((path) => JSON.parse(readFileSync(resolve(ROOT_DIRECTORY, path), 'utf8')));

const keysOf = ({ packages, field }) =>
  new Set(packages.flatMap((manifest) => Object.keys(manifest[field] ?? {})));

const collectKnown = () => {
  const files = listTrackedFiles();
  const packages = readPackages({ files });
  return {
    identifiers: collectKnownIdentifiers(),
    fileNames: new Set(files.map((path) => path.split('/').pop())),
    testEndings: pathEndingsOf({ paths: files }),
    scripts: keysOf({ packages, field: 'scripts' }),
    binaries: new Set([
      ...keysOf({ packages, field: 'dependencies' }),
      ...keysOf({ packages, field: 'devDependencies' }),
    ]),
  };
};

const collectKnownIdentifiers = () =>
  new Set(
    git({
      args: ['grep', '-I', '-h', '-o', '-E', '[A-Za-z_][A-Za-z0-9_]+', '--', ...SOURCE_PATHSPEC],
    }).split('\n'),
  );

const isKnownFile = ({ path, fileName, known }) => {
  const isTracked = isTestPath({ path })
    ? isKnownTestPath({ path, endings: known.testEndings })
    : known.fileNames.has(fileName);
  return isTracked || isKnownPath({ path });
};

const collectLineMisses = ({ location, doc, line, known }) => {
  const misses = [];
  for (const [, target] of line.matchAll(/\]\(([^)#\s]+)(?:#[^)]*)?\)/g)) {
    if (EXTERNAL_TARGET.test(target)) {
      continue;
    }
    if (!existsSync(resolve(ROOT_DIRECTORY, dirname(doc), target))) {
      misses.push({ location, kind: 'link', ref: target });
    }
  }
  for (const [, raw] of line.matchAll(/`([^`\s]+)`/g)) {
    const token = raw.replace(/\(\)$/, '');
    const path = token.replace(LINE_SUFFIX, '');
    const isAnchored = PATH_ANCHOR.test(path) && !PATH_PLACEHOLDER.test(path);
    const isGlob = isAnchored && GLOB_MARK.test(path);
    if (isGlob && !isLiveGlob({ pattern: path })) {
      misses.push({ location, kind: 'glob', ref: path });
    }
    if (isAnchored && !isGlob && !isKnownPath({ path })) {
      misses.push({ location, kind: 'path', ref: path });
    }
    const fileName = FILE_NAME.exec(path)?.[1];
    const isFileName =
      fileName != null &&
      !FILE_PLACEHOLDER.test(path) &&
      !isAnchored &&
      !PATH_PLACEHOLDER.test(path) &&
      !GLOB_MARK.test(path);
    if (isFileName && !isKnownFile({ path, fileName, known })) {
      misses.push({ location, kind: 'file', ref: path });
    }
    if (IDENTIFIER.test(token) && !known.identifiers.has(token)) {
      misses.push({ location, kind: 'symbol', ref: token });
    }
  }
  return misses;
};

const collectDocMisses = ({ doc, known }) =>
  numberedLines({ text: readFileSync(resolve(ROOT_DIRECTORY, doc), 'utf8') }).flatMap(
    ({ line, number, isFenced }) => {
      const location = `${doc}:${number}`;
      const scriptMisses = unknownScriptsOf({ line, isFenced, ...known }).map((ref) => ({
        location,
        kind: 'script',
        ref: `pnpm ${ref}`,
      }));
      return isFenced
        ? scriptMisses
        : [...scriptMisses, ...collectLineMisses({ location, doc, line, known })];
    },
  );

const docs = listPages({ root: ROOT_DIRECTORY });
const known = collectKnown();
const allMisses = docs.flatMap((doc) => collectDocMisses({ doc, known }));
const usedAllowlistRefs = new Set(
  allMisses.filter(({ ref }) => ALLOWLIST_REASON_BY_REF.has(ref)).map(({ ref }) => ref),
);
const misses = allMisses.filter(({ ref }) => !ALLOWLIST_REASON_BY_REF.has(ref));
const unusedAllowlistRefs = [...ALLOWLIST_REASON_BY_REF.keys()].filter(
  (ref) => !usedAllowlistRefs.has(ref),
);

if (misses.length > 0) {
  console.error(
    `Docs name what does not exist, fix the name or take it out:\n${misses
      .map(({ location, kind, ref }) => `${location} ${kind} ${ref}`)
      .join('\n')}`,
  );
  process.exitCode = 1;
}
if (unusedAllowlistRefs.length > 0) {
  console.error(`Allowlisted but no longer referenced:\n${unusedAllowlistRefs.join('\n')}`);
  process.exitCode = 1;
}
if (misses.length === 0 && unusedAllowlistRefs.length === 0) {
  console.log(
    `Doc references OK: ${docs.length} docs, ${ALLOWLIST_REASON_BY_REF.size} allowlisted`,
  );
}
