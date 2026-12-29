import { isWindows } from '../../shared/platform/isWindows';
import { isWindowsPath } from '../../shared/utils/nativePath/isWindowsPath';

type Params = {
  readonly command: string;
};

type TokenParams = {
  readonly token: string;
};

const MAX_LABEL_CHARS = 60;
const INTERPRETERS = new Set(['node', 'python', 'python3', 'ruby', 'deno', 'tsx', 'ts-node']);

const PROGRAM_ENDING = /\.(?:exe|cmd|bat)$/i;

const lastSegmentOf = ({ token }: TokenParams): string =>
  token.split(isWindows() ? /[\\/]/ : '/').pop() ?? token;

const isPlaced = ({ token }: TokenParams): boolean =>
  token.startsWith('/') ||
  token.startsWith('./') ||
  (isWindows() && (token.startsWith('.\\') || isWindowsPath({ path: token })));

const shortToken = ({ token }: TokenParams): string =>
  isPlaced({ token }) ? lastSegmentOf({ token }) : token;

const programOf = ({ token }: TokenParams): string => {
  const program = lastSegmentOf({ token }).replace(/^-/, '');
  return isWindows() ? program.replace(PROGRAM_ENDING, '') : program;
};

export const foregroundLabelOf = ({ command }: Params): string => {
  const [first, ...others] = command.split(/\s+/).filter((token) => token !== '');
  if (first === undefined) {
    return '';
  }
  const [second, ...rest] = others;
  const head = programOf({ token: first });
  const isScriptRun =
    INTERPRETERS.has(head) &&
    second !== undefined &&
    (second.includes('/') || (isWindows() && second.includes('\\')));
  const words = isScriptRun
    ? [
        lastSegmentOf({ token: second }).replace(/\.(?:c|m)?js$/, ''),
        ...rest.map((token) => shortToken({ token })),
      ]
    : [head, ...others.map((token) => shortToken({ token }))];
  const label = words.join(' ');
  return label.length > MAX_LABEL_CHARS ? `${label.slice(0, MAX_LABEL_CHARS - 1)}…` : label;
};
