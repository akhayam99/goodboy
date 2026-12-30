import { isWindows } from '../../shared/platform/isWindows';

const SEGMENT = String.raw`[^\s/\\'"\x60,;:()<>{}\[\]]+`;
const SEPARATED = String.raw`[\\/]${SEGMENT}`;
const PATH_PATTERN = new RegExp(
  String.raw`(?<![\w.)\]/\\])(?:(?:~|[A-Za-z]:)(?:${SEPARATED})+|(?:${SEPARATED}){2,})`,
  'g',
);

const SYSTEM_PATH = /^[/](?:dev|tmp|usr|bin|etc|opt|var)[/]/;

const WINDOWS_HOME = /(?<![a-z0-9])[a-z]:[\\/]+users[\\/]+[^\\/:"'\x60<>|\n]{1,64}(?=[\\/])/gi;

type Params = {
  readonly text: string;
};

type KeepParams = Params & {
  readonly isSystemKept?: boolean;
};

const leafOf = ({ text }: Params): string => {
  const parts = text.split(/[\\/]/).filter((part) => part.length > 0);
  return parts[parts.length - 1] ?? '';
};

export const withoutAbsolutePaths = ({ text, isSystemKept = false }: KeepParams): string =>
  (isWindows() ? text.replace(WINDOWS_HOME, '~') : text).replace(PATH_PATTERN, (path) =>
    isSystemKept && path !== text && SYSTEM_PATH.test(path) ? path : leafOf({ text: path }),
  );
