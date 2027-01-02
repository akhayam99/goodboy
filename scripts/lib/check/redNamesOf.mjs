import { relative } from 'node:path';

const ANSI = /\u001b\[[0-9;?]*[A-Za-z]/g;
const TURBO_PREFIX = /^(@?[\w/-]+):typecheck: /;
const TYPE_ERROR = /^(\S[^(]*)\((\d+),\d+\): error (TS\d+: .*)$/;
const LINT_PROBLEM = /^\s+(\d+):\d+\s+error\s+(.*\S)\s*$/;
const SOURCE_PATH = /^(?:\/|[A-Z]:\\).*\.(?:tsx?|mjs|cjs|js|jsx)$/;

const plain = ({ text }) => text.replace(ANSI, '').split('\n');

const fromTypes = ({ text, packageDirs }) =>
  plain({ text }).flatMap((line) => {
    const name = TURBO_PREFIX.exec(line)?.[1];
    const match = TYPE_ERROR.exec(line.replace(TURBO_PREFIX, ''));
    if (match === null) {
      return [];
    }
    const folder = packageDirs[name] ?? '';
    const path = folder === '' ? match[1] : `${folder}/${match[1]}`;
    return [`${path}:${match[2]} ${match[3]}`];
  });

const fromLint = ({ text, root }) => {
  let file = '';
  return plain({ text }).flatMap((line) => {
    if (SOURCE_PATH.test(line)) {
      file = relative(root, line);
      return [];
    }
    const match = LINT_PROBLEM.exec(line);
    return match === null ? [] : [`${file}:${match[1]} ${match[2].replace(/\s{2,}/g, '  ')}`];
  });
};

const fromFormat = ({ text }) =>
  plain({ text }).flatMap((line) => {
    const path = /^\[(?:warn|error)\] (\S+\.\w+)(?::.*)?$/.exec(line)?.[1];
    return path === undefined ? [] : [path];
  });

const fromDashes = ({ text }) =>
  plain({ text }).flatMap((line) => (/^\s+- \S/.test(line) ? [line.trim().slice(2)] : []));

const fromDocs = ({ text }) => [
  ...plain({ text }).filter((line) => /^\S+\.md:\d+ /.test(line)),
  ...fromDashes({ text }),
];

const fromCommits = ({ text }) => {
  let header = '';
  return plain({ text }).flatMap((line) => {
    if (line.includes('input: ')) {
      header = line.slice(line.indexOf('input: ') + 'input: '.length);
      return [];
    }
    const isProblem = /^✖\s+(?!\s|found)/.test(line);
    return isProblem ? [`${line.replace(/^✖\s+/, '')} in "${header}"`] : [];
  });
};

const fromRust = ({ text }) =>
  plain({ text }).filter((line) => /^error(?:\[E\d+\])?: |^\s+--> |^Diff in /.test(line));

const READERS = {
  types: fromTypes,
  lint: fromLint,
  format: fromFormat,
  rules: fromDashes,
  baselines: fromDashes,
  docs: fromDocs,
  commits: fromCommits,
  rust: fromRust,
};

export const redNamesOf = ({ step, text, root, packageDirs }) => [
  ...new Set(READERS[step]?.({ text, root, packageDirs }) ?? []),
];
