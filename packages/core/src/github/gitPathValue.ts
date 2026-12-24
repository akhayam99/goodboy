type Params = {
  readonly text: string;
};

const BACKSLASH = 92;
const SIMPLE_ESCAPES: Readonly<Record<string, number>> = {
  a: 7,
  b: 8,
  f: 12,
  n: 10,
  r: 13,
  t: 9,
  v: 11,
  '"': 34,
  '\\': BACKSLASH,
};

const unquoteGitPath = ({ text }: Params): string => {
  const encoder = new TextEncoder();
  const bytes: number[] = [];
  let index = 0;
  while (index < text.length) {
    const char = text.charAt(index);
    if (char !== '\\') {
      const point = text.codePointAt(index) ?? 0;
      const literal = String.fromCodePoint(point);
      bytes.push(...encoder.encode(literal));
      index += literal.length;
      continue;
    }
    const octal = text.slice(index + 1, index + 4);
    if (/^[0-3][0-7]{2}$/.test(octal)) {
      bytes.push(Number.parseInt(octal, 8));
      index += 4;
      continue;
    }
    const simple = SIMPLE_ESCAPES[text.charAt(index + 1)];
    bytes.push(simple ?? BACKSLASH);
    index += simple === undefined ? 1 : 2;
  }
  return new TextDecoder().decode(new Uint8Array(bytes));
};

export const gitPathValue = ({ text }: Params): string =>
  text.startsWith('"') && text.endsWith('"') && text.length >= 2
    ? unquoteGitPath({ text: text.slice(1, -1) })
    : text;
