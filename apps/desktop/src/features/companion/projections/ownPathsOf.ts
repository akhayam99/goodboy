type Params = {
  readonly command: string;
  readonly folder: string;
};

type WordParams = {
  readonly word: string;
  readonly root: string;
};

const HAS_OWN_RULES = /<<|(?:^|\s)#/;

const PIECES = /(?:"[^"]*"|'[^']*'|\\[^]|[^\s;&|()<>"'\\])+|["'\\]|[\s;&|()<>]+/g;

const UNTOLD = /["'`$\\{}]|\.\./;

const GOES_IN = new Set(['cd', 'pushd']);

const NEXT_IS_A_FOLDER = new Set(['-C', '--dir', '--cwd', '--directory', '--prefix', '--chdir']);

const GOES_ELSEWHERE =
  /^(?:popd|chdir|chroot|ssh|docker|podman|kubectl|nsenter|sudo|su|eval|--filter|-C.+|--(?:dir|cwd|directory|prefix|chdir|filter)=.*)$/;

const ownPathOf = ({ word, root }: WordParams): string | null => {
  const quote = word.startsWith('"') || word.startsWith("'") ? word.charAt(0) : '';
  const path = quote === '' ? word : word.slice(1, -1);
  const rest = path.slice(root.length);
  if (!path.startsWith(root) || UNTOLD.test(path) || (quote !== '' && !word.endsWith(quote))) {
    return null;
  }
  if (rest === '') {
    return `${quote}.${quote}`;
  }
  return rest.startsWith('/') ? `${quote}.${rest}${quote}` : null;
};

export const ownPathsOf = ({ command, folder }: Params): string => {
  const root = folder.replace(/\/+$/, '');
  if (!root.startsWith('/') || HAS_OWN_RULES.test(command)) {
    return command;
  }
  let isElsewhere = false;
  let before: string | null = null;
  const sent: string[] = [];
  for (const piece of command.match(PIECES) ?? []) {
    if (/^[\s;&|()<>]/.test(piece)) {
      isElsewhere ||= before !== null && GOES_IN.has(before) && /[;&|()<>\n]/.test(piece);
      sent.push(piece);
      continue;
    }
    if (/^["'\\]$/.test(piece)) {
      return command;
    }
    const said = piece.replace(/["'\\]/g, '');
    const own = isElsewhere ? null : ownPathOf({ word: piece, root });
    const isOwnFolder = own !== null && /^["']?\.\/?["']?$/.test(own);
    sent.push(own ?? piece);
    if (before !== null && (GOES_IN.has(before) || NEXT_IS_A_FOLDER.has(before))) {
      isElsewhere ||= !(GOES_IN.has(before) && isOwnFolder);
    }
    isElsewhere ||= GOES_ELSEWHERE.test(said);
    before = said;
  }
  return sent.join('');
};
