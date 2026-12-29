import { keptTailOf } from './keptTailOf';
import type { Redacted } from './redacted';

type Params = {
  readonly text: string;
  readonly source: string;
};

const HOME_PATH_PATTERN =
  /(?:\/Users|\/home|[A-Za-z]:\\Users|[A-Za-z]:\/Users)[\\/]([^\\/\s"'`)]+)((?:[\\/][^\\/\s"'`)]+)*)[\\/]?/g;

const TILDE_PATH_PATTERN = /(?<![\w~])~((?:[\\/][^\\/\s"'`)]+)+)/g;

const PERSONAL_ROOT_PATTERN =
  /(\/(?:Volumes|mnt|media|tmp|private\/tmp|private\/var\/folders|var\/folders))((?:\/[^/\s"'`)]+)+)/g;

const MIN_NAME_LENGTH = 3;

type TailParams = {
  readonly tail: string;
};

const tailOf = ({ tail }: TailParams): string =>
  keptTailOf({ segments: tail.split(/[\\/]/).filter((segment) => segment !== '') });

type UsersParams = Pick<Params, 'source'>;

const usersIn = ({ source }: UsersParams): ReadonlyArray<string> =>
  [...new Set([...source.matchAll(HOME_PATH_PATTERN)].map((match) => match[1] ?? ''))].filter(
    (user) => user.length >= MIN_NAME_LENGTH,
  );

export const redactUnixPaths = ({ text, source }: Params): Redacted => ({
  users: usersIn({ source }),
  text: text
    .replace(HOME_PATH_PATTERN, (_match, _user: string, tail: string) => `~${tailOf({ tail })}`)
    .replace(TILDE_PATH_PATTERN, (_match, tail: string) => `~${tailOf({ tail })}`)
    .replace(
      PERSONAL_ROOT_PATTERN,
      (_match, root: string, tail: string) => `${root}${tailOf({ tail })}`,
    ),
});
