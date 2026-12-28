type Params = {
  readonly command: string;
};

const BREAKS: ReadonlySet<string> = new Set(['&', '|', ';', '\n']);
const QUOTES: ReadonlySet<string> = new Set(['"', "'"]);

const isNaming = ({ command }: Params): boolean => {
  const [first = '', ...rest] = command.split('=');
  return rest.length > 0 && !command.includes(' ') && /^\w+$/.test(first);
};

export const shellPartsOf = ({ command }: Params): ReadonlyArray<string> => {
  const parts: string[] = [];
  let part = '';
  let quote: string | null = null;
  for (const char of command) {
    if (quote === null && BREAKS.has(char)) {
      parts.push(part);
      part = '';
      continue;
    }
    const isQuote = QUOTES.has(char) && (quote === null || quote === char);
    if (isQuote) {
      quote = quote === null ? char : null;
    }
    part += char;
  }
  return [...parts, part]
    .map((text) => text.trim())
    .filter((text) => text !== '' && !isNaming({ command: text }));
};
