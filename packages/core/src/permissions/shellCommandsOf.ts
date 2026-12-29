type Params = {
  readonly command: string;
};

export type ShellCommand = Readonly<{
  text: string;
  head: string;
  words: string;
  program: string;
}>;

type TakeParams = {
  readonly pattern: RegExp;
  readonly from: number;
};

const REDIRECT = /^(?:\d+|\*|\{\w+\})?(?:&>>?|<<<|<<-?|<>|<&|<(?!\()|>>|>&|>\||>(?!\())[^\S\r\n]*/;
const BREAK = /^[;|&\r\n]/;
const SPACE = /^[^\S\r\n]+/;
const WORD =
  /^(?:\\(?:[\s\S]|$)|"(?:\\[\s\S]|[^"\\])*(?:"|\\?$)|'[^']*(?:'|$)|[<>]\(|[^\s\\"'<>&|;])+/;
const HERE_DOC = '<<';
const HERE_STRING = '<<<';
const LINE_ENDS: ReadonlySet<string> = new Set(['\n', '\r']);

export const shellCommandsOf = ({ command }: Params): ReadonlyArray<ShellCommand> => {
  const commands: Array<ShellCommand> = [];
  let words: Array<string> = [];
  let headLength: number | null = null;
  let hasHereDoc = false;
  let start = 0;
  let at = 0;

  const take = ({ pattern, from }: TakeParams): string =>
    pattern.exec(command.slice(from))?.[0] ?? '';
  const close = (): void => {
    commands.push({
      text: command.slice(start, at).trim(),
      head: words.slice(0, headLength ?? words.length).join(' '),
      words: words.join(' '),
      program: words[0] ?? '',
    });
  };

  while (at < command.length) {
    const redirect = take({ pattern: REDIRECT, from: at });
    if (redirect !== '') {
      hasHereDoc ||= redirect.includes(HERE_DOC) && !redirect.includes(HERE_STRING);
      headLength ??= words.length > 0 ? words.length : null;
      at += redirect.length;
      at += take({ pattern: WORD, from: at }).length;
      continue;
    }
    const end = take({ pattern: BREAK, from: at });
    if (end !== '') {
      if (hasHereDoc && LINE_ENDS.has(end)) {
        break;
      }
      close();
      words = [];
      headLength = null;
      at += end.length;
      start = at;
      continue;
    }
    const word = take({ pattern: WORD, from: at });
    if (word !== '') {
      words.push(word);
    }
    at += word === '' ? Math.max(1, take({ pattern: SPACE, from: at }).length) : word.length;
  }
  close();
  return commands;
};
