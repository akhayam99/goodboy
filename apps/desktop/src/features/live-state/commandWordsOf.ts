import { withoutProgramEnding } from '@goodboy/core/permissions';
import { baseNameOf } from '../../shared/utils/nativePath/baseNameOf';

type Params = {
  readonly text: string;
};

type SystemParams = Params & {
  readonly isWindows: boolean;
};

type CommandParams = SystemParams & {
  readonly isPowerShell: boolean;
};

type StepsParams = SystemParams & {
  readonly depth: number;
};

type UnwrapParams = {
  readonly tokens: ReadonlyArray<string>;
};

type PayloadParams = UnwrapParams & {
  readonly isWindows: boolean;
};

const SETUP_PROGRAMS: ReadonlySet<string> = new Set(['cd', 'export', 'source', 'set', 'unset']);
const SETUP_PROGRAMS_ON_WINDOWS: ReadonlySet<string> = new Set([...SETUP_PROGRAMS, 'set-location']);
const SHELLS: ReadonlySet<string> = new Set(['sh', 'bash', 'zsh', 'fish', 'dash']);
const SCRIPT_RUNNERS: ReadonlySet<string> = new Set([
  'pnpm',
  'npm',
  'yarn',
  'bun',
  'npx',
  'cargo',
  'make',
  'just',
  'vitest',
  'jest',
  'turbo',
]);
const VALUE_OPTIONS: ReadonlySet<string> = new Set([
  '--filter',
  '-F',
  '--dir',
  '-C',
  '--prefix',
  '--cwd',
  '--workspace',
  '--manifest-path',
  '--package',
  '-p',
]);
const MAX_SCRIPT_WORDS = 2;
const MAX_SHELL_DEPTH = 2;
const SHORT_FLAGS = /^-[a-z]+$/;
const POWERSHELLS: ReadonlySet<string> = new Set(['powershell', 'pwsh']);
const POWERSHELL_FLAGS: ReadonlySet<string> = new Set(['-c', '-command']);
const TOKEN = /[ \t\r]*(&&|\|\||[;|&\n]|(?:"(?:\\.|[^"\\])*"|'[^']*'|\\.|[^\s;&|"'\\])+)/y;
const WORD_PART = /"((?:\\.|[^"\\])*)"|'([^']*)'|\\(.)|([^"'\\]+)/g;
const SEPARATOR = /^(?:&&|\|\||[;|&\n])$/;
const SCRIPT_WORD = /^\w[\w.:@+-]*$/;
const UNESCAPE = /\\(.)/g;

const programNameOf = ({ text, isWindows }: SystemParams): string => {
  const file = baseNameOf({ path: text });
  const name = isWindows ? withoutProgramEnding({ name: file }) : file;
  return name === '' ? text : name;
};

const isSetup = ({ text, isWindows }: SystemParams): boolean =>
  isWindows ? SETUP_PROGRAMS_ON_WINDOWS.has(text.toLowerCase()) : SETUP_PROGRAMS.has(text);

const unquotedShellWord = ({ text }: Params): string =>
  Array.from(text.matchAll(WORD_PART), (part) =>
    part[1] === undefined ? (part[2] ?? part[3] ?? part[4] ?? '') : part[1].replace(UNESCAPE, '$1'),
  ).join('');

const shellTokensOf = ({ text }: Params): ReadonlyArray<string> => {
  const tokens: Array<string> = [];
  TOKEN.lastIndex = 0;
  for (let match = TOKEN.exec(text); match !== null; match = TOKEN.exec(text)) {
    const token = match[1];
    if (token === undefined) {
      break;
    }
    tokens.push(SEPARATOR.test(token) ? token : unquotedShellWord({ text: token }));
  }
  return tokens;
};

const commandStepsOf = ({
  text,
  isWindows,
}: SystemParams): ReadonlyArray<ReadonlyArray<string>> => {
  const steps: Array<Array<string>> = [[]];
  for (const token of shellTokensOf({ text })) {
    if (SEPARATOR.test(token)) {
      steps.push([]);
      continue;
    }
    steps.at(-1)?.push(token);
  }
  return steps.map((step) => {
    if (isWindows && step[0]?.startsWith('$') === true && step[1] === '=') {
      return [];
    }
    const start = step.findIndex((token) => !token.includes('='));
    return start === -1 ? [] : step.slice(start);
  });
};

const shellPayloadOf = ({ tokens, isWindows }: PayloadParams): string | null => {
  const [program, ...rest] = tokens;
  const name = program === undefined ? '' : programNameOf({ text: program, isWindows });
  const shell = isWindows ? name.toLowerCase() : name;
  const isPowerShell = isWindows && POWERSHELLS.has(shell);
  if (!isPowerShell && !SHELLS.has(shell)) {
    return null;
  }
  const flag = rest.findIndex((token) =>
    isPowerShell
      ? POWERSHELL_FLAGS.has(token.toLowerCase())
      : SHORT_FLAGS.test(token) && token.includes('c'),
  );
  return flag === -1 ? null : (rest[flag + 1] ?? null);
};

const scriptWordsOf = ({ tokens }: UnwrapParams): ReadonlyArray<string> => {
  const words: Array<string> = [];
  let index = 0;
  while (index < tokens.length && words.length < MAX_SCRIPT_WORDS) {
    const token = tokens[index] ?? '';
    index += 1;
    if (VALUE_OPTIONS.has(token)) {
      index += 1;
      continue;
    }
    if (token.startsWith('-')) {
      if (words.length > 0) {
        break;
      }
      continue;
    }
    if (!SCRIPT_WORD.test(token)) {
      break;
    }
    words.push(token);
  }
  return words;
};

const wordsOfSteps = ({ text, depth, isWindows }: StepsParams): string | null => {
  const steps = commandStepsOf({ text, isWindows });
  const tokens =
    steps.find((step) => step.length > 0 && !isSetup({ text: step[0] ?? '', isWindows })) ??
    steps.find((step) => step.length > 0) ??
    [];
  const payload = shellPayloadOf({ tokens, isWindows });
  if (payload !== null && depth < MAX_SHELL_DEPTH) {
    return wordsOfSteps({ text: payload, depth: depth + 1, isWindows });
  }
  const [program, ...rest] = tokens;
  if (program === undefined) {
    return null;
  }
  const name = programNameOf({ text: program, isWindows });
  if (!SCRIPT_RUNNERS.has(name)) {
    return name;
  }
  return [name, ...scriptWordsOf({ tokens: rest })].join(' ');
};

export const commandWordsOf = ({ text, isPowerShell, isWindows }: CommandParams): string | null =>
  wordsOfSteps({ text: isPowerShell ? text.replaceAll('\\', '/') : text, depth: 0, isWindows });
