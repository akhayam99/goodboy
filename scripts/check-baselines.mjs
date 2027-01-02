import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { basename, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = join(fileURLToPath(import.meta.url), '..', '..');
const DEFAULT_BASE = 'origin/main';
const EXCEPTIONS_FILE = 'baseline-exceptions.json';
const SUPPRESSIONS_PATHSPEC = 'eslint-suppressions*.json';
const SUPPRESSIONS_NAME = /^eslint-suppressions[a-z-]*\.json$/;
const ALLOWED_ROOT = 'apps/desktop/src/__tests__';
const ALLOWED_TEXT = 'const ALLOWED';
const NO_MATCH = 1;
const SEPARATOR = ' > ';

const flatten = ({ value, trail }) => {
  if (typeof value === 'number') {
    return [{ trail, count: value }];
  }
  if (typeof value !== 'object' || value === null) {
    return [];
  }
  return Object.entries(value).flatMap(([key, child]) =>
    flatten({ value: child, trail: [...trail, key] }),
  );
};

export const baselineEntries = ({ path, text }) => {
  const rule = basename(path).replace(/(\.baseline)?\.json$/, '');
  return flatten({ value: JSON.parse(text), trail: [] }).map(({ trail, count }) => ({
    key: trail.join(SEPARATOR),
    rule,
    trail,
    count,
  }));
};

const skipString = ({ text, at }) => {
  const quote = text[at];
  let index = at + 1;
  while (index < text.length && text[index] !== quote) {
    index += text[index] === '\\' ? 2 : 1;
  }
  return index + 1;
};

const OPENERS = new Set(['{', '[', '(']);
const CLOSERS = new Set(['}', ']', ')']);

const closingIndex = ({ text, from }) => {
  let depth = 0;
  let index = from;
  while (index < text.length) {
    const char = text[index];
    if (char === "'" || char === '"' || char === '`') {
      index = skipString({ text, at: index });
      continue;
    }
    if (OPENERS.has(char)) {
      depth += 1;
    }
    if (CLOSERS.has(char)) {
      depth -= 1;
      if (depth === 0) {
        return index;
      }
    }
    index += 1;
  }
  return -1;
};

const afterBracket = ({ text, from }) => {
  const close = closingIndex({ text, from });
  return close < 0 ? text.length : close + 1;
};

const stringAt = ({ text, at }) => text.slice(at + 1, skipString({ text, at }) - 1);

const valueCount = ({ value }) => {
  const trimmed = value.trim();
  if (/^\d+$/.test(trimmed)) {
    return Number(trimmed);
  }
  const counted = /\bcount\s*:\s*(\d+)/.exec(trimmed);
  return trimmed.startsWith('{') && counted !== null ? Number(counted[1]) : 1;
};

const objectEntries = ({ body }) => {
  const entries = [];
  let index = 0;
  while (index < body.length) {
    const char = body[index];
    if (char !== "'" && char !== '"') {
      index = OPENERS.has(char) ? afterBracket({ text: body, from: index }) : index + 1;
      continue;
    }
    const key = stringAt({ text: body, at: index });
    const afterKey = skipString({ text: body, at: index });
    const colon = body.indexOf(':', afterKey);
    if (colon < 0 || body.slice(afterKey, colon).trim() !== '') {
      index = afterKey;
      continue;
    }
    let end = colon + 1;
    while (end < body.length && body[end] !== ',') {
      const next = body[end];
      if (next === "'" || next === '"' || next === '`') {
        end = skipString({ text: body, at: end });
        continue;
      }
      end = OPENERS.has(next) ? afterBracket({ text: body, from: end }) : end + 1;
    }
    entries.push({ key, count: valueCount({ value: body.slice(colon + 1, end) }) });
    index = end + 1;
  }
  return entries;
};

const setEntries = ({ body }) => {
  const keys = [];
  let index = 0;
  while (index < body.length) {
    const char = body[index];
    if (char === "'" || char === '"') {
      keys.push({ key: stringAt({ text: body, at: index }), count: 1 });
      index = skipString({ text: body, at: index });
      continue;
    }
    index += 1;
  }
  return keys;
};

const ALLOWED_DECLARATION = /\bconst ALLOWED\b[^=]*=\s*/g;

export const allowedEntries = ({ path, text }) => {
  const rule = basename(path).replace(/\.test\.tsx?$/, '');
  return [...text.matchAll(ALLOWED_DECLARATION)].flatMap((match) => {
    const start = match.index + match[0].length;
    const isSet = text.startsWith('new Set(', start);
    const open = isSet ? text.indexOf('[', start) : start;
    if (open < 0 || (!isSet && text[open] !== '{')) {
      return [];
    }
    const close = closingIndex({ text, from: open });
    if (close < 0) {
      return [];
    }
    const body = text.slice(open + 1, close);
    const entries = isSet ? setEntries({ body }) : objectEntries({ body });
    return entries.map(({ key, count }) => ({
      key: `ALLOWED${SEPARATOR}${key}`,
      rule,
      trail: [key],
      count,
    }));
  });
};

const entriesOf = ({ path, kind, text }) =>
  kind === 'json' ? baselineEntries({ path, text }) : allowedEntries({ path, text });

const isExcepted = ({ entry, exceptions }) =>
  exceptions.some(
    (exception) =>
      entry.trail.includes(exception.file) &&
      (exception.rule === entry.rule || entry.trail.includes(exception.rule)) &&
      entry.count <= exception.count,
  );

const PATH_SHAPED = /\.(?:tsx?|mjs|rs|css|json|ya?ml|toml|md)$/;
const SRC_ROOT = 'apps/desktop/src';

export const pathCandidates = ({ path }) => [
  path,
  join(SRC_ROOT, path),
  path.startsWith('@/') ? join(SRC_ROOT, path.slice(2)) : path,
];

const pathIndexOf = ({ entry }) => entry.trail.findIndex((part) => PATH_SHAPED.test(part));

const scopeOf = ({ entry }) => {
  const at = pathIndexOf({ entry });
  return at < 0 ? null : entry.trail.filter((_, index) => index !== at).join(SEPARATOR);
};

const topKeysOf = ({ kind, text }) => {
  if (kind !== 'json') {
    return null;
  }
  const parsed = JSON.parse(text);
  return typeof parsed === 'object' && parsed !== null ? new Set(Object.keys(parsed)) : null;
};

const isNewRule = ({ entry, baseTopKeys, path }) =>
  baseTopKeys !== null &&
  !SUPPRESSIONS_NAME.test(basename(path)) &&
  pathIndexOf({ entry }) > 0 &&
  !baseTopKeys.has(entry.trail[0]);

const freedBudgets = ({ baseEntries, headCounts, existedAtBase }) => {
  const budgets = new Map();
  for (const entry of baseEntries) {
    const scope = scopeOf({ entry });
    const freed = entry.count - (headCounts.get(entry.key) ?? 0);
    if (scope === null || freed <= 0) {
      continue;
    }
    if (!existedAtBase({ path: entry.trail[pathIndexOf({ entry })] })) {
      continue;
    }
    budgets.set(scope, (budgets.get(scope) ?? 0) + freed);
  }
  return budgets;
};

const deadKeyLines = ({ path, headEntries, fileExists }) =>
  headEntries.flatMap((entry) => {
    const at = pathIndexOf({ entry });
    if (at < 0 || fileExists({ path: entry.trail[at] })) {
      return [];
    }
    return [`  - ${path} ${entry.key}: names a file that does not exist, remove the key`];
  });

const positiveEntries = ({ entries }) => entries.filter((entry) => entry.count > 0);

const isSuppressionPath = ({ path }) => SUPPRESSIONS_NAME.test(basename(path));

const suppressionCountsOf = ({ files, read }) => {
  const counts = new Map();
  for (const { path, kind } of files) {
    const text = isSuppressionPath({ path }) ? read({ path }) : null;
    if (text === null) {
      continue;
    }
    for (const entry of entriesOf({ path, kind, text })) {
      counts.set(entry.key, Math.max(counts.get(entry.key) ?? 0, entry.count));
    }
  }
  return counts;
};

const isCoveredBy = ({ entries, counts }) =>
  entries.every((entry) => (counts.get(entry.key) ?? 0) >= entry.count);

const countsByKey = ({ entries }) => {
  const counts = new Map();
  for (const entry of entries) {
    counts.set(entry.key, (counts.get(entry.key) ?? 0) + entry.count);
  }
  return counts;
};

const poolKeyed = ({ entries }) =>
  entries.map((entry) => ({ ...entry, key: entry.trail.join(SEPARATOR) }));

const newSectionsOf = ({ path, baseText, headText }) => {
  if (isSuppressionPath({ path }) || baseText === null || headText === null) {
    return [];
  }
  const baseKeys = topKeysOf({ kind: 'json', text: baseText });
  const parsed = JSON.parse(headText);
  if (baseKeys === null || typeof parsed !== 'object' || parsed === null) {
    return [];
  }
  const entries = baselineEntries({ path, text: headText });
  return Object.keys(parsed)
    .filter(
      (key) =>
        !baseKeys.has(key) &&
        !PATH_SHAPED.test(key) &&
        typeof parsed[key] === 'object' &&
        parsed[key] !== null,
    )
    .map((key) => ({
      path: `${path}#${key}`,
      entries: entries
        .filter((entry) => entry.trail[0] === key)
        .map((entry) => ({ ...entry, key: entry.trail.slice(1).join(SEPARATOR) })),
    }));
};

const ledgerCountLines = ({ files, baseFiles, readBase, readHead, exceptions }) => {
  if (baseFiles.length === 0) {
    return [];
  }
  const headPaths = new Set(files.map(({ path }) => path));
  const basePaths = new Set(baseFiles.map(({ path }) => path));
  const removed = baseFiles.filter(
    ({ path, kind }) =>
      !headPaths.has(path) &&
      readBase({ path }) !== null &&
      (readHead({ path }) === null || kind === 'allowed'),
  );
  const pool = countsByKey({
    entries: poolKeyed({
      entries: removed.flatMap(({ path, kind }) =>
        entriesOf({ path, kind, text: readBase({ path }) }),
      ),
    }),
  });
  const added = files
    .filter(({ path }) => !basePaths.has(path) && readHead({ path }) !== null)
    .map(({ path, kind }) => ({
      path,
      entries: poolKeyed({ entries: entriesOf({ path, kind, text: readHead({ path }) }) }),
    }));
  const sections = files
    .filter(({ path, kind }) => kind === 'json' && basePaths.has(path))
    .flatMap(({ path }) =>
      newSectionsOf({ path, baseText: readBase({ path }), headText: readHead({ path }) }),
    );
  const candidates = [...added, ...sections];
  const carried = candidates.filter(({ entries }) => {
    const positive = positiveEntries({ entries });
    return positive.length > 0 && takeCovered({ entries: positive, pool });
  });
  const fresh = candidates.filter(
    ({ path }) =>
      !carried.some((file) => file.path === path) &&
      !exceptions.some((exception) => exception.rule === 'ledger-count' && exception.file === path),
  );
  const removedGuards = Math.max(0, removed.length - carried.length);
  const debtLines = sections.flatMap(({ path, entries }) => {
    const positive = positiveEntries({ entries });
    const isCarried = carried.some((file) => file.path === path);
    if (positive.length === 0 || isCarried) {
      return [];
    }
    if (
      hasFileException({ exceptions, rule: 'new', path, total: totalOf({ entries: positive }) })
    ) {
      return [];
    }
    return [
      `  - ${path}: new section above zero that no removed guard carries, a section starts at zero (owner exception rule "new")`,
    ];
  });
  if (fresh.length <= removedGuards) {
    return debtLines;
  }
  return [
    `  - ${fresh.length} new ledgers against ${removedGuards} removed: a new guard needs a guard removed (${fresh.map(({ path }) => path).join(', ')}, owner exception rule "ledger-count")`,
    ...debtLines,
  ];
};

const takeCovered = ({ entries, pool }) => {
  if (!entries.every((entry) => (pool.get(entry.key) ?? 0) >= entry.count)) {
    return false;
  }
  for (const entry of entries) {
    pool.set(entry.key, (pool.get(entry.key) ?? 0) - entry.count);
  }
  return true;
};

const totalOf = ({ entries }) => entries.reduce((sum, entry) => sum + entry.count, 0);

const hasFileException = ({ exceptions, rule, path, total }) =>
  exceptions.some(
    (exception) => exception.rule === rule && exception.file === path && total <= exception.count,
  );

const liveEntries = ({ entries, fileExists }) =>
  entries.filter((entry) => {
    const at = pathIndexOf({ entry });
    return at < 0 || fileExists({ path: entry.trail[at] });
  });

const fileLevelLines = ({ files, baseFiles, readBase, readHead, exceptions, fileExists }) => {
  const headSuppressions = suppressionCountsOf({ files, read: readHead });
  const headPaths = new Set(files.map(({ path }) => path));
  const added = files.flatMap(({ path, kind }) => {
    const headText = readHead({ path });
    return readBase({ path }) === null && headText !== null
      ? [{ path, entries: entriesOf({ path, kind, text: headText }) }]
      : [];
  });
  const removed = baseFiles.flatMap(({ path, kind }) => {
    const baseText = readBase({ path });
    return !headPaths.has(path) && readHead({ path }) === null && baseText !== null
      ? [
          {
            path,
            entries: liveEntries({
              entries: entriesOf({ path, kind, text: baseText }),
              fileExists,
            }),
          },
        ]
      : [];
  });
  const addedPool = countsByKey({ entries: added.flatMap(({ entries }) => entries) });
  const removedPool = countsByKey({ entries: removed.flatMap(({ entries }) => entries) });
  const newLines = added.flatMap(({ path, entries }) => {
    const positive = positiveEntries({ entries });
    if (positive.length === 0 || takeCovered({ entries: positive, pool: removedPool })) {
      return [];
    }
    if (
      hasFileException({ exceptions, rule: 'new', path, total: totalOf({ entries: positive }) })
    ) {
      return [];
    }
    return [`  - ${path}: new baseline file, a ledger starts at zero (owner exception rule "new")`];
  });
  const removedLines = removed.flatMap(({ path, entries }) => {
    const positive = positiveEntries({ entries });
    if (positive.length === 0 || takeCovered({ entries: positive, pool: addedPool })) {
      return [];
    }
    if (
      isSuppressionPath({ path }) &&
      isCoveredBy({ entries: positive, counts: headSuppressions })
    ) {
      return [];
    }
    if (
      hasFileException({ exceptions, rule: 'removed', path, total: totalOf({ entries: positive }) })
    ) {
      return [];
    }
    return [
      `  - ${path}: baseline removed while it still held debt (owner exception rule "removed")`,
    ];
  });
  return [...newLines, ...removedLines];
};

export const findGrowth = ({
  files,
  baseFiles = [],
  readBase,
  readHead,
  exceptions,
  fileExists = () => true,
  existedAtBase = () => true,
}) => [
  ...fileLevelLines({ files, baseFiles, readBase, readHead, exceptions, fileExists }),
  ...ledgerCountLines({ files, baseFiles, readBase, readHead, exceptions }),
  ...files.flatMap(({ path, kind }) => {
    const headText = readHead({ path });
    const baseText = readBase({ path });
    if (headText === null) {
      return [];
    }
    const headEntries = entriesOf({ path, kind, text: headText });
    const dead = kind === 'json' ? deadKeyLines({ path, headEntries, fileExists }) : [];
    if (baseText === null) {
      return dead;
    }
    const baseEntries = entriesOf({ path, kind, text: baseText });
    const baseCounts = new Map(baseEntries.map((entry) => [entry.key, entry.count]));
    if (isSuppressionPath({ path })) {
      for (const [key, count] of suppressionCountsOf({ files: baseFiles, read: readBase })) {
        baseCounts.set(key, Math.max(baseCounts.get(key) ?? 0, count));
      }
    }
    const headCounts = new Map(headEntries.map((entry) => [entry.key, entry.count]));
    const baseTopKeys = topKeysOf({ kind, text: baseText });
    const budgets = freedBudgets({ baseEntries, headCounts, existedAtBase });
    const grown = headEntries.flatMap((entry) => {
      const before = baseCounts.get(entry.key) ?? 0;
      if (entry.count <= before || isExcepted({ entry, exceptions })) {
        return [];
      }
      if (isNewRule({ entry, baseTopKeys, path })) {
        return [];
      }
      const scope = scopeOf({ entry });
      const budget = scope === null ? 0 : (budgets.get(scope) ?? 0);
      if (before === 0 && entry.count <= budget) {
        budgets.set(scope, budget - entry.count);
        return [];
      }
      return [`  - ${path} ${entry.key}: ${entry.count} (base ${before})`];
    });
    return [...grown, ...dead];
  }),
];

export const parseExceptions = ({ text }) => {
  const parsed = JSON.parse(text);
  const isValid =
    Array.isArray(parsed) &&
    parsed.every(
      (entry) =>
        typeof entry === 'object' &&
        entry !== null &&
        typeof entry.rule === 'string' &&
        typeof entry.file === 'string' &&
        typeof entry.count === 'number' &&
        typeof entry.reason === 'string' &&
        entry.reason !== '' &&
        typeof entry.release === 'string',
    );
  if (!isValid) {
    throw new Error(`${EXCEPTIONS_FILE} must be a list of { rule, file, count, reason, release }`);
  }
  return parsed;
};

const git = ({ args, root = REPO_ROOT }) =>
  execFileSync('git', args, {
    cwd: root,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'ignore'],
  });

const readHead = ({ path }) => {
  const full = join(REPO_ROOT, path);
  return existsSync(full) ? readFileSync(full, 'utf8') : null;
};

const gitShowOrNull = ({ base, path }) => {
  try {
    return git({ args: ['show', `${base}:${path}`] });
  } catch {
    return null;
  }
};

const readBaseFrom = ({ base }) => {
  const known = new Map();
  return ({ path }) => {
    if (!known.has(path)) {
      known.set(path, gitShowOrNull({ base, path }));
    }
    return known.get(path);
  };
};

const existedAtBaseFrom = ({ base }) => {
  let known = null;
  return ({ path }) => {
    known ??= new Set(baseTrackedFiles({ base, pathspec: '.' }));
    return pathCandidates({ path }).some((candidate) => known.has(candidate));
  };
};

const fileExistsAtHead = ({ path }) =>
  pathCandidates({ path }).some((candidate) => existsSync(join(REPO_ROOT, candidate)));

const trackedFiles = ({ pathspec }) =>
  git({ args: ['ls-files', '-z', '--', pathspec] })
    .split('\0')
    .filter((path) => path !== '');

const baseTrackedFiles = ({ base, pathspec, root }) =>
  git({ args: ['ls-tree', '-r', '-z', '--name-only', base, '--', pathspec], root })
    .split('\0')
    .filter((path) => path !== '');

const baseFilesHolding = ({ base, text, pathspec, root }) => {
  try {
    return git({
      args: ['grep', '--files-with-matches', '-z', '--fixed-strings', text, base, '--', pathspec],
      root,
    })
      .split('\0')
      .filter((entry) => entry !== '')
      .map((entry) => entry.slice(base.length + 1));
  } catch (error) {
    if (error.status === NO_MATCH) {
      return [];
    }
    throw error;
  }
};

const BASELINE_NAME = /\.baseline\.json$/;

export const discoverBaseFiles = ({ base, root = REPO_ROOT }) => {
  const baselines = baseTrackedFiles({ base, pathspec: '.', root })
    .filter((path) => BASELINE_NAME.test(path) || SUPPRESSIONS_NAME.test(path))
    .map((path) => ({ path, kind: 'json' }));
  const allowlists = baseFilesHolding({ base, text: ALLOWED_TEXT, pathspec: ALLOWED_ROOT, root })
    .filter((path) => /\.tsx?$/.test(path))
    .map((path) => ({ path, kind: 'allowed' }));
  return [...baselines, ...allowlists];
};

export const discoverFiles = () => {
  const baselines = [
    ...trackedFiles({ pathspec: '*.baseline.json' }),
    ...trackedFiles({ pathspec: SUPPRESSIONS_PATHSPEC }),
  ].map((path) => ({
    path,
    kind: 'json',
  }));
  const allowlists = trackedFiles({ pathspec: ALLOWED_ROOT })
    .filter((path) => /\.tsx?$/.test(path))
    .filter((path) => readHead({ path })?.includes(ALLOWED_TEXT) === true)
    .map((path) => ({ path, kind: 'allowed' }));
  return [...baselines, ...allowlists];
};

const baseFromArgs = ({ args }) => {
  const at = args.indexOf('--base');
  return at >= 0 && args[at + 1] !== undefined ? args[at + 1] : DEFAULT_BASE;
};

export const run = ({ args }) => {
  const base = baseFromArgs({ args });
  try {
    git({ args: ['rev-parse', '--verify', '--quiet', `${base}^{commit}`] });
  } catch {
    throw new Error(`base ref ${base} not found: run git fetch origin main`);
  }
  const exceptionsText = readHead({ path: EXCEPTIONS_FILE });
  return findGrowth({
    files: discoverFiles(),
    baseFiles: discoverBaseFiles({ base }),
    readBase: readBaseFrom({ base }),
    readHead,
    fileExists: fileExistsAtHead,
    existedAtBase: existedAtBaseFrom({ base }),
    exceptions: exceptionsText === null ? [] : parseExceptions({ text: exceptionsText }),
  });
};

const isMain = process.argv[1] === fileURLToPath(import.meta.url);

if (isMain) {
  try {
    const lines = run({ args: process.argv.slice(2) });
    if (lines.length === 0) {
      console.log('baselines ok');
    } else {
      console.error(
        `baselines failed: ${lines.length} entr${lines.length === 1 ? 'y' : 'ies'} grew or name a missing file`,
      );
      console.error(lines.join('\n'));
      console.error(
        `\nA baseline only falls. Fix the code instead. Only the owner raises one, with an entry in ${EXCEPTIONS_FILE} (rule, file, count, reason, release). docs/ratchets.md explains.`,
      );
      process.exitCode = 1;
    }
  } catch (error) {
    console.error(`baselines failed: ${error instanceof Error ? error.message : String(error)}`);
    process.exitCode = 1;
  }
}
