import { askedCommandOf } from '../permissions/askedCommandOf';
import { commandToolOf } from '../permissions/commandToolOf';
import { isShortName } from '../permissions/isShortName';
import { openedNameOf } from '../permissions/openedNameOf';
import { bashGrantMatches } from './bashGrantMatches';
import { queryCallOf } from '../query-call/queryCallOf';
import type { AutoJobName } from './jobs';
import { roleToolFlagsOf } from './roleToolFlags';
import { isAbsolutePath } from '@goodboy/types/helpers';
import { pathContains } from '../monitoring/pathContains';

export type ChildAskVerdict =
  | Readonly<{ kind: 'row'; fact: string }>
  | Readonly<{ kind: 'read'; fact: string }>
  | Readonly<{ kind: 'bridge'; fact: string }>
  | Readonly<{ kind: 'card' }>;

export type ChildAskVerdictParams = {
  readonly job: AutoJobName | null;
  readonly toolName: string;
  readonly input: unknown;
  readonly mountRoots: ReadonlyArray<string>;
  readonly isWindows: boolean;
};

const READ_TOOLS: ReadonlySet<string> = new Set(['Read', 'Grep', 'Glob']);

const COMPOUND_SHELL = /[;&|`<>\n]|\$\(/;

const SECRET_SEGMENTS: ReadonlySet<string> = new Set([
  '.ssh',
  '.aws',
  '.gnupg',
  '.kube',
  '.netrc',
  '.npmrc',
  '.pgpass',
  '.pypirc',
  'credentials',
  'credentials.json',
  'id_dsa',
  'id_dsa.pub',
  'id_ecdsa',
  'id_ecdsa.pub',
  'id_ed25519',
  'id_ed25519.pub',
  'id_rsa',
  'id_rsa.pub',
]);

const SECRET_ENDINGS: ReadonlyArray<string> = ['.jks', '.key', '.keystore', '.p12', '.pem', '.pfx'];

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

type RowParams = {
  readonly job: AutoJobName | null;
  readonly command: string;
  readonly mountRoots: ReadonlyArray<string>;
  readonly isWindows: boolean;
};

const isGrantedByRole = ({ job, command, mountRoots, isWindows }: RowParams): boolean => {
  if (job === null || COMPOUND_SHELL.test(command)) {
    return false;
  }
  const flags = roleToolFlagsOf({ role: job, mountRoots, isWindows });
  const text = command.trim();
  if (!flags.isGrantOnly) {
    return false;
  }
  const isDenied = flags.denied.some((grant) => bashGrantMatches({ grant, command: text }));
  return !isDenied && flags.allowed.some((grant) => bashGrantMatches({ grant, command: text }));
};

const GRAPHQL_COMMAND = /^gh\s+api\s+graphql/;

type SystemParams = {
  readonly isWindows: boolean;
};

const bridgeReadFactOf = ({ isWindows }: SystemParams): string =>
  `gh api graphql is not run. Read the pull request, its checks and its review threads with \`${queryCallOf({ isWindows })} github pr\`, \`pr-checks\` and \`pr-comments\`. Continue the agent.`;

type PathParams = {
  readonly path: string;
  readonly mountRoots: ReadonlyArray<string>;
};

type SystemPathParams = {
  readonly path: string;
  readonly isWindows: boolean;
};

const hasPlace = ({ path, isWindows }: SystemPathParams): boolean =>
  isWindows ? isAbsolutePath({ path }) : path.startsWith('/');

const isInsideMounts = ({ path, mountRoots }: PathParams): boolean =>
  mountRoots.some((root) => pathContains({ root, path }));

type NameParams = {
  readonly name: string;
};

const isSecretName = ({ name }: NameParams): boolean =>
  SECRET_SEGMENTS.has(name) || /^\.env(?:rc)?(?:$|[._-])/.test(name);

const hasSecretEnding = ({ name }: NameParams): boolean =>
  SECRET_ENDINGS.some((ending) => name.endsWith(ending));

export const isSecretPath = ({ path, isWindows }: SystemPathParams): boolean => {
  const reading = path.toUpperCase().toLowerCase();
  if (!isWindows) {
    return (
      hasSecretEnding({ name: reading }) ||
      reading.split('/').some((name) => isSecretName({ name }))
    );
  }
  const written = reading.split(/[\\/]/);
  const opened = written.map((name) => openedNameOf({ name }));
  return (
    [written.at(-1) ?? '', opened.at(-1) ?? ''].some((name) => hasSecretEnding({ name })) ||
    [...written, ...opened].some((name) => isSecretName({ name }) || isShortName({ name }))
  );
};

export type ChildAskCallParams = {
  readonly toolName: string;
  readonly input: unknown;
  readonly isWindows?: boolean;
};

export const childAskCallOf = ({
  toolName,
  input,
  isWindows = false,
}: ChildAskCallParams): string => {
  const command = askedCommandOf({ toolName, input, isWindows }) ?? '';
  if (command !== '') {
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
  isWindows,
}: ChildAskVerdictParams): ChildAskVerdict => {
  const tool = commandToolOf({ toolName, isWindows });
  if (tool !== null) {
    const command = askedCommandOf({ toolName, input, isWindows }) ?? '';
    if (GRAPHQL_COMMAND.test(command.trim())) {
      return { kind: 'bridge', fact: bridgeReadFactOf({ isWindows }) };
    }
    const canBeGranted = tool.shell === 'bash' && command !== '';
    if (canBeGranted && isGrantedByRole({ job, command, mountRoots, isWindows })) {
      return {
        kind: 'row',
        fact: `The ${job ?? 'job'} grants cover it, so it was not run: ${command}. Continue the agent.`,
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
  if (path === null || !hasPlace({ path, isWindows }) || isSecretPath({ path, isWindows })) {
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
