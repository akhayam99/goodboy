import { isFileName } from './isFileName';
import { keptTailOf } from './keptTailOf';
import { nameEndOf } from './nameEndOf';
import { pathEndOf } from './pathEndOf';
import type { Redacted } from './redacted';

type Params = {
  readonly text: string;
};

const PATH_START =
  /(?<![A-Za-z0-9])[Ff][Ii][Ll][Ee]:[\\/]{1,4}|(?<![\w~])~(?=[\\/])|(?:\/[A-Za-z])?\/(?:Users|home)(?=[\\/])|\/(?:Volumes|mnt|media|tmp|private\/tmp|private\/var\/folders|var\/folders)(?=\/)|(?<![A-Za-z0-9])(?:[\\/]{2,4}\?[\\/]{1,2})?[A-Za-z]:(?=[\\/])|(?<![\\\w:])\\{2,4}(?:\?\\{1,2}(?:UNC\\{1,2})?)?(?=[^\\\s?])/g;
const UNIX_HOME = /\/(?:Users|home)$/;
const DRIVE = /[A-Za-z]:$/;
const SEPARATORS = /[\\/]+/;
const FIRST_NAME = /^[\\/]{1,4}([^\\/]{1,40})[\\/]/;
const FIRST_NAME_REACH = 48;
const HOMES: ReadonlySet<string> = new Set(['users', 'home']);
const FILE_ADDRESS = /^file:/i;
const REDACTED_URL = '[url]';
const SIGNS = ':;,.!?';
const SYSTEM_FOLDERS: ReadonlySet<string> = new Set([
  'windows',
  'program files',
  'program files (x86)',
]);

type RedactedRootParams = {
  readonly root: string;
  readonly segments: ReadonlyArray<string>;
};

type RedactedRoot = {
  readonly head: string;
  readonly user: string | null;
  readonly segments: ReadonlyArray<string>;
};

type NameParams = {
  readonly name: string;
};

const isSystemFolder = ({ name }: NameParams): boolean => SYSTEM_FOLDERS.has(name.toLowerCase());

const userIn = ({ segments }: Pick<RedactedRootParams, 'segments'>): string | null => {
  const at = segments.findIndex((segment) => HOMES.has(segment.toLowerCase()));
  return at === -1 ? null : (segments[at + 1] ?? null);
};

const redactedRootOf = ({ root, segments }: RedactedRootParams): RedactedRoot | null => {
  if (FILE_ADDRESS.test(root)) {
    return { head: REDACTED_URL, user: userIn({ segments }), segments: [] };
  }
  const [first = '', ...rest] = segments;
  if (UNIX_HOME.test(root)) {
    return first === '' ? null : { head: '~', user: first, segments: rest };
  }
  const drive = DRIVE.exec(root)?.[0] ?? null;
  if (drive === null) {
    const isShare = root.startsWith('\\');
    return isShare && segments.length < 2
      ? null
      : { head: isShare ? '/' : root, user: null, segments };
  }
  if (first === '' || isSystemFolder({ name: first })) {
    return null;
  }
  if (first.toLowerCase() !== 'users') {
    return { head: drive, user: null, segments };
  }
  const [user = null, ...below] = rest;
  return user === null ? null : { head: '~', user, segments: below };
};

type EndParams = Params & {
  readonly from: number;
};

const withoutSignsEndOf = ({ text, from }: EndParams): number => {
  let end = nameEndOf({ text, from });
  while (SIGNS.includes(text.charAt(end - 1))) {
    end -= 1;
  }
  return end;
};

const startsInSystem = ({ text, from }: EndParams): boolean =>
  isSystemFolder({
    name: FIRST_NAME.exec(text.slice(from, from + FIRST_NAME_REACH))?.[1] ?? '',
  });

const MIN_NAME_LENGTH = 3;

type UsersParams = {
  readonly users: ReadonlyArray<string>;
};

const userWordsOf = ({ users }: UsersParams): ReadonlyArray<string> =>
  [...new Set(users.flatMap((user) => [user, ...user.split(/(?:[\s,]|%20)+/)]))]
    .filter((word) => word.length >= MIN_NAME_LENGTH)
    .sort((left, right) => right.length - left.length);

export const redactWindowsPaths = ({ text }: Params): Redacted => {
  const users: string[] = [];
  let kept = '';
  let from = 0;
  for (const match of text.matchAll(PATH_START)) {
    if (match.index < from) {
      continue;
    }
    const bodyStart = match.index + match[0].length;
    if (DRIVE.test(match[0]) && startsInSystem({ text, from: bodyStart })) {
      continue;
    }
    const { end: pathEnd, isQuoted } = pathEndOf({ text, start: match.index, from: bodyStart });
    const lastName = text.slice(bodyStart, pathEnd).split(SEPARATORS).at(-1) ?? '';
    const isWhole = isQuoted || lastName === '' || isFileName({ name: lastName });
    const end = isWhole ? pathEnd : withoutSignsEndOf({ text, from: pathEnd });
    const segments = text
      .slice(bodyStart, end)
      .split(SEPARATORS)
      .filter((segment) => segment !== '');
    const place = redactedRootOf({ root: match[0], segments });
    if (place === null) {
      continue;
    }
    if (place.user !== null) {
      users.push(place.user);
    }
    kept += `${text.slice(from, match.index)}${place.head}${keptTailOf({ segments: place.segments })}`;
    from = end;
  }
  return { text: kept + text.slice(from), users: userWordsOf({ users }) };
};
