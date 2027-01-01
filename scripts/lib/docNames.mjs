const TEST_FILE = /(?:\.test\.(?:tsx?|mjs)|(?:^|[_/])tests?\.rs)$/;
const CODE_SPAN = /`([^`]+)`/g;
const PNPM_CALL = /(?:^|[\s;&|("])pnpm\s+([^`;&|)]+)/g;
const FLAGS_WITH_VALUE = new Set(['--filter', '-F', '--dir', '-C']);
const SCRIPT_NAME = /^[a-z][a-z0-9]*(?:[:-][a-z0-9]+)*$/;
const PNPM_COMMANDS = new Set([
  'add',
  'approve-builds',
  'audit',
  'create',
  'dedupe',
  'dlx',
  'exec',
  'import',
  'install',
  'link',
  'list',
  'outdated',
  'patch',
  'prune',
  'rebuild',
  'remove',
  'store',
  'unlink',
  'update',
  'why',
]);

export const isTestPath = ({ path }) => path.includes('/') && TEST_FILE.test(path);

export const pathEndingsOf = ({ paths }) =>
  new Set(
    paths
      .filter((path) => isTestPath({ path }))
      .flatMap((path) => {
        const parts = path.split('/');
        return parts.map((_, index) => parts.slice(index).join('/'));
      }),
  );

export const isKnownTestPath = ({ path, endings }) =>
  endings.has(path.replace(/^(?:\.\.?\/)+/, ''));

const calledNameOf = ({ call }) => {
  const words = call.trim().split(/\s+/);
  let index = 0;
  while (index < words.length && words[index].startsWith('-')) {
    index += FLAGS_WITH_VALUE.has(words[index]) ? 2 : 1;
  }
  const isRun = words[index] === 'run';
  return { name: words[isRun ? index + 1 : index] ?? '', isRun };
};

const commandsOf = ({ line, isFenced }) =>
  isFenced ? [line] : [...line.matchAll(CODE_SPAN)].map(([, code]) => code);

export const unknownScriptsOf = ({ line, isFenced, scripts, binaries }) =>
  commandsOf({ line, isFenced })
    .flatMap((command) =>
      [...command.matchAll(PNPM_CALL)].map(([, call]) => calledNameOf({ call })),
    )
    .filter(({ name }) => SCRIPT_NAME.test(name) && !scripts.has(name))
    .filter(({ name, isRun }) => isRun || (!PNPM_COMMANDS.has(name) && !binaries.has(name)))
    .map(({ name }) => name);
