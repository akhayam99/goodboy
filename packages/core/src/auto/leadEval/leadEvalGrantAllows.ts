type GrantAllowsParams = {
  readonly allowed: ReadonlyArray<string>;
  readonly denied: ReadonlyArray<string>;
  readonly command: string;
};

type MatchParams = {
  readonly pattern: string;
  readonly command: string;
};

type BodyParams = {
  readonly pattern: string;
};

const grantBodyOf = ({ pattern }: BodyParams): string =>
  pattern.startsWith('Bash(') && pattern.endsWith(')') ? pattern.slice(5, -1) : pattern;

const globMatches = ({ pattern, command }: MatchParams): boolean => {
  const parts = pattern.split('*');
  const first = parts[0] ?? '';
  if (!command.startsWith(first)) {
    return false;
  }
  if (parts.length === 1) {
    return command === first;
  }
  let at = first.length;
  for (const part of parts.slice(1, -1)) {
    const found = command.indexOf(part, at);
    if (found === -1) {
      return false;
    }
    at = found + part.length;
  }
  const last = parts[parts.length - 1] ?? '';
  return command.length - last.length >= at && command.endsWith(last);
};

const grantMatches = ({ pattern, command }: MatchParams): boolean => {
  const body = grantBodyOf({ pattern });
  if (body.endsWith(':*')) {
    const prefix = body.slice(0, -2);
    return command === prefix || command.startsWith(`${prefix} `);
  }
  return globMatches({ pattern: body, command });
};

export const leadEvalGrantAllows = ({ allowed, denied, command }: GrantAllowsParams): boolean =>
  allowed.some((pattern) => grantMatches({ pattern, command })) &&
  !denied.some((pattern) => grantMatches({ pattern, command }));
