type Params = {
  readonly text: string;
};

type TokenParams = {
  readonly token: string;
};

const LEAD_CHARS = '("\'`[';
const TRAIL_CHARS = ')"\'`],;:!?.';
const SEGMENT_RE = /^[\w.@-]+$/;
const EXTENSION_RE = /^[A-Za-z0-9]{1,8}$/;
const LETTER_RE = /[A-Za-z]/;

const isFileNameOf = ({ token }: TokenParams): boolean => {
  const dot = token.lastIndexOf('.');
  if (dot < 1 || !SEGMENT_RE.test(token)) {
    return false;
  }
  const extension = token.slice(dot + 1);
  return EXTENSION_RE.test(extension) && LETTER_RE.test(extension);
};

const shortTokenOf = ({ token }: TokenParams): string => {
  let start = 0;
  let end = token.length;
  while (start < end && LEAD_CHARS.includes(token.charAt(start))) {
    start += 1;
  }
  while (end > start && TRAIL_CHARS.includes(token.charAt(end - 1))) {
    end -= 1;
  }
  const core = token.slice(start, end);
  const slash = core.lastIndexOf('/');
  if (slash < 0 || core.includes('://')) {
    return token;
  }
  const name = core.slice(slash + 1);
  if (!isFileNameOf({ token: name })) {
    return token;
  }
  return `${token.slice(0, start)}${name}${token.slice(end)}`;
};

export const shortPathsOf = ({ text }: Params): string =>
  text
    .split(' ')
    .map((token) => shortTokenOf({ token }))
    .join(' ');
