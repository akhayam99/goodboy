import { existsSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

const REPO_ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const SKIPPED_DIRECTORIES = new Set([
  'node_modules',
  'dist',
  'target',
  'gen',
  '__tests__',
  'MockScene',
]);
const SOURCE_FILE = /\.tsx?$/;
const TEST_FILE = /\.test\.tsx?$/;
const UTILITY = /(?<![\w-])((?:p|px|py|pt|pb|gap|gap-x|gap-y)-\d+(?:\.\d+)?)(?![\w.-])/g;
const SINGLE_FIX = /^`((?:p|px|py|pt|pb|gap|gap-x|gap-y)-\d+(?:\.\d+)?)`$/;
const AUDIT_FILE = /^`([^`:]+):(\d+)`$/;
const NAMES_OF_GAP = { 2: 'tight', 4: 'default', 8: 'section' };
const NAMES_OF_PADDING = { 4: 'default', 6: 'inset', 8: 'section' };
const PADDING_AXES = new Set(['p', 'px', 'py', 'pt', 'pb']);
const GAP_AXES = new Set(['gap', 'gap-x', 'gap-y']);

const toPosix = ({ path }) => path.split(sep).join('/');

const repoPathOf = ({ auditPath }) =>
  auditPath.startsWith('ui/')
    ? `packages/ui/src/${auditPath.slice(3)}`
    : `apps/desktop/src/${auditPath}`;

export const rowsOf = ({ text }) => {
  const byFile = new Map();
  for (const line of text.split('\n')) {
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());
    const located = AUDIT_FILE.exec(cells[0] ?? '');
    if (located === null || cells.length < 5) {
      continue;
    }
    const path = repoPathOf({ auditPath: located[1] });
    const cls = (cells[1] ?? '').replace(/`/g, '');
    const fix = SINGLE_FIX.exec(cells[3] ?? '')?.[1] ?? null;
    byFile.set(path, [...(byFile.get(path) ?? []), { line: Number(located[2]), cls, fix }]);
  }
  return byFile;
};

export const renameOf = ({ utility }) => {
  const split = utility.lastIndexOf('-');
  const axis = utility.slice(0, split);
  const value = utility.slice(split + 1);
  if (GAP_AXES.has(axis) && NAMES_OF_GAP[value] !== undefined) {
    return `${axis}-${NAMES_OF_GAP[value]}`;
  }
  if (PADDING_AXES.has(axis) && NAMES_OF_PADDING[value] !== undefined) {
    return `${axis}-${NAMES_OF_PADDING[value]}`;
  }
  return utility;
};

export const fixFor = ({ rows, utility, line }) => {
  const candidates = rows.filter((row) => row.cls === utility && row.fix !== null);
  const fixes = [...new Set(candidates.map((row) => row.fix))];
  if (fixes.length === 1) {
    return { fix: fixes[0], isAmbiguous: false };
  }
  const here = candidates.find((row) => row.line === line);
  if (here !== undefined) {
    return { fix: here.fix, isAmbiguous: false };
  }
  return { fix: null, isAmbiguous: fixes.length > 1 };
};

const OFF_SCALE_UTILITY =
  /^(?:(?:p|py|pt|pb)-3|gap(?:-[xy])?-[36]|(?:p|px|py|pt|pb)-(?:5|7|9|\d\d))$/;

export const transformText = ({ text, rows }) => {
  const changes = [];
  const review = [];
  const lines = text.split('\n').map((source, index) => {
    const number = index + 1;
    return source.replace(UTILITY, (utility) => {
      const { fix, isAmbiguous } = fixFor({ rows, utility, line: number });
      if (fix === null && OFF_SCALE_UTILITY.test(utility)) {
        review.push({
          line: number,
          utility,
          reason: isAmbiguous ? 'the audit gives several fixes' : 'the audit has no single fix',
        });
        return utility;
      }
      const next = renameOf({ utility: fix ?? utility });
      if (next !== utility) {
        changes.push({ line: number, from: utility, to: next });
      }
      return next;
    });
  });
  return { text: lines.join('\n'), changes, review };
};

const walk = ({ directory }) =>
  readdirSync(directory).flatMap((entry) => {
    if (SKIPPED_DIRECTORIES.has(entry)) {
      return [];
    }
    const full = join(directory, entry);
    return statSync(full).isDirectory() ? walk({ directory: full }) : [full];
  });

export const filesOf = ({ folder }) =>
  walk({ directory: folder }).filter((full) => SOURCE_FILE.test(full) && !TEST_FILE.test(full));

export const run = ({ folder, auditText, isWriting, log, root = REPO_ROOT }) => {
  const rowsByFile = auditText === null ? new Map() : rowsOf({ text: auditText });
  let changedLines = 0;
  let reviewLines = 0;
  let changedFiles = 0;
  for (const full of filesOf({ folder })) {
    const path = toPosix({ path: relative(root, full) });
    const before = readFileSync(full, 'utf8');
    const { text, changes, review } = transformText({
      text: before,
      rows: rowsByFile.get(path) ?? [],
    });
    changes.forEach(({ line, from, to }) => log(`${path}:${line}  ${from} -> ${to}`));
    review.forEach(({ line, utility, reason }) =>
      log(`${path}:${line}  ${utility}  needs review: ${reason}`),
    );
    changedLines += changes.length;
    reviewLines += review.length;
    if (text !== before) {
      changedFiles += 1;
      if (isWriting) {
        writeFileSync(full, text);
      }
    }
  }
  log(
    `${isWriting ? 'wrote' : 'dry run:'} ${changedLines} classes in ${changedFiles} files, ${reviewLines} need review`,
  );
  return { changedLines, changedFiles, reviewLines };
};

const argValue = ({ args, name }) => {
  const at = args.indexOf(name);
  return at === -1 ? null : (args[at + 1] ?? null);
};

const main = () => {
  const args = process.argv.slice(2);
  const folderArg = args.find(
    (arg, index) => !arg.startsWith('--') && args[index - 1] !== '--audit',
  );
  if (folderArg === undefined) {
    console.error(
      'usage: node scripts/spacing-codemod.mjs <folder> [--audit <spacing.md>] [--write]',
    );
    process.exit(2);
  }
  const folder = resolve(REPO_ROOT, folderArg);
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    console.error(`not a folder: ${folderArg}`);
    process.exit(2);
  }
  const auditArg = argValue({ args, name: '--audit' });
  run({
    folder,
    auditText: auditArg === null ? null : readFileSync(resolve(auditArg), 'utf8'),
    isWriting: args.includes('--write'),
    log: (message) => console.log(message),
  });
};

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  main();
}
