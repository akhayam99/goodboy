type GrantParams = {
  readonly grant: string;
  readonly command: string;
};

type GlobParams = {
  readonly pattern: string;
  readonly text: string;
};

type InnerParams = {
  readonly grant: string;
};

const BASH_OPEN = 'Bash(';

const innerOf = ({ grant }: InnerParams): string =>
  grant.startsWith(BASH_OPEN) && grant.endsWith(')') ? grant.slice(BASH_OPEN.length, -1) : grant;

const globMatches = ({ pattern, text }: GlobParams): boolean => {
  const parts = pattern.split('*');
  if (parts.length === 1) {
    return text === pattern;
  }
  const first = parts[0] ?? '';
  const last = parts[parts.length - 1] ?? '';
  if (!text.startsWith(first) || !text.endsWith(last)) {
    return false;
  }
  const end = text.length - last.length;
  let at = first.length;
  if (end < at) {
    return false;
  }
  for (const part of parts.slice(1, -1)) {
    const found = text.indexOf(part, at);
    if (found === -1 || found + part.length > end) {
      return false;
    }
    at = found + part.length;
  }
  return true;
};

export const bashGrantMatches = ({ grant, command }: GrantParams): boolean => {
  const inner = innerOf({ grant });
  if (inner.endsWith(':*')) {
    const prefix = inner.slice(0, -2);
    return command === prefix || command.startsWith(`${prefix} `);
  }
  return globMatches({ pattern: inner, text: command });
};
