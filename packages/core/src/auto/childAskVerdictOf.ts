import { JOBS, type AutoJobName } from './jobs';

export type ChildAskVerdict =
  | Readonly<{ kind: 'row'; fact: string }>
  | Readonly<{ kind: 'read'; fact: string }>
  | Readonly<{ kind: 'card' }>;

export type ChildAskVerdictParams = {
  readonly job: AutoJobName | null;
  readonly toolName: string;
  readonly input: unknown;
  readonly mountRoots: ReadonlyArray<string>;
};

const HISTORY_ROW_VERBS: ReadonlySet<string> = new Set([
  'add',
  'commit',
  'rebase',
  'reset',
  'cherry-pick',
  'restore',
  'switch',
  'checkout',
  'branch',
  'revert',
  'stash',
  'merge',
  'tag',
  'worktree',
  'reflog',
  'update-ref',
  'status',
  'log',
  'diff',
  'show',
  'rev-parse',
]);

const READ_TOOLS: ReadonlySet<string> = new Set(['Read', 'Grep', 'Glob']);

const COMPOUND_SHELL = /[;&|`<>\n]|\$\(/;

const SECRET_SEGMENTS: ReadonlySet<string> = new Set([
  '.ssh',
  '.aws',
  '.gnupg',
  '.netrc',
  'id_rsa',
]);

type InputParams = {
  readonly input: unknown;
  readonly key: string;
};

const textOfInput = ({ input, key }: InputParams): string | null => {
  if (typeof input !== 'object' || input === null) {
    return null;
  }
  const value: unknown = Reflect.get(input, key);
  return typeof value === 'string' && value !== '' ? value : null;
};

type CommandParams = {
  readonly command: string;
};

const gitVerbOf = ({ command }: CommandParams): string | null => {
  if (COMPOUND_SHELL.test(command)) {
    return null;
  }
  const words = command.trim().split(/\s+/);
  if (words[0] !== 'git') {
    return null;
  }
  let index = 1;
  while (index < words.length) {
    const word = words[index] ?? '';
    if (word === '-C' || word === '-c') {
      index += 2;
      continue;
    }
    return word.startsWith('-') ? null : word;
  }
  return null;
};

const isForced = ({ command }: CommandParams): boolean =>
  /(^|\s)(--force\S*|-f)(\s|$)/.test(command);

type RowParams = {
  readonly job: AutoJobName | null;
  readonly command: string;
};

const isHistoryRowCovering = ({ job, command }: RowParams): boolean => {
  if (job === null || JOBS[job].set !== 'history') {
    return false;
  }
  const verb = gitVerbOf({ command });
  if (verb === null || !HISTORY_ROW_VERBS.has(verb)) {
    return false;
  }
  return verb === 'worktree' || !isForced({ command });
};

type PathParams = {
  readonly path: string;
  readonly mountRoots: ReadonlyArray<string>;
};

const isInsideMounts = ({ path, mountRoots }: PathParams): boolean =>
  mountRoots.some((root) => {
    const base = root.endsWith('/') ? root : `${root}/`;
    return path === root || path.startsWith(base);
  });

type SecretParams = {
  readonly path: string;
};

const isSecretPath = ({ path }: SecretParams): boolean =>
  path.split('/').some((segment) => SECRET_SEGMENTS.has(segment) || segment.startsWith('.env'));

export type ChildAskCallParams = {
  readonly toolName: string;
  readonly input: unknown;
};

export const childAskCallOf = ({ toolName, input }: ChildAskCallParams): string => {
  const command = textOfInput({ input, key: 'command' });
  if (toolName === 'Bash' && command !== null) {
    return command;
  }
  const path =
    textOfInput({ input, key: 'file_path' }) ??
    textOfInput({ input, key: 'path' }) ??
    textOfInput({ input, key: 'pattern' });
  return path === null ? toolName : `${toolName} ${path}`;
};

export const childAskVerdictOf = ({
  job,
  toolName,
  input,
  mountRoots,
}: ChildAskVerdictParams): ChildAskVerdict => {
  if (toolName === 'Bash') {
    const command = textOfInput({ input, key: 'command' });
    if (command !== null && isHistoryRowCovering({ job, command })) {
      return {
        kind: 'row',
        fact: `The ${job ?? 'job'} row covers it, so it was not run: ${command}. Continue the agent.`,
      };
    }
    return { kind: 'card' };
  }
  if (!READ_TOOLS.has(toolName)) {
    return { kind: 'card' };
  }
  const path =
    textOfInput({ input, key: 'file_path' }) ??
    textOfInput({ input, key: 'path' }) ??
    textOfInput({ input, key: 'pattern' });
  if (path === null || !path.startsWith('/') || isSecretPath({ path })) {
    return { kind: 'card' };
  }
  if (isInsideMounts({ path, mountRoots })) {
    return { kind: 'card' };
  }
  return {
    kind: 'read',
    fact: `A read outside the mounts is not granted yet, so it was not run: ${path}. Continue the agent without it.`,
  };
};
