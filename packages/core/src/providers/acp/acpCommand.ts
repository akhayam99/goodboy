type Params = {
  readonly command: string;
  readonly argsText: string;
};

export type AcpCommandCheck =
  | {
      readonly kind: 'ok';
      readonly command: string;
      readonly args: ReadonlyArray<string>;
    }
  | { readonly kind: 'invalid'; readonly reason: string };

type SplitParams = {
  readonly text: string;
};

export const splitAcpArgs = ({ text }: SplitParams): ReadonlyArray<string> | null => {
  const words: Array<string> = [];
  let current = '';
  let quote: string | null = null;
  let isWordOpen = false;
  for (const char of text) {
    if (quote !== null) {
      if (char === quote) {
        quote = null;
        continue;
      }
      current += char;
      continue;
    }
    if (char === '"' || char === "'") {
      quote = char;
      isWordOpen = true;
      continue;
    }
    if (/\s/.test(char)) {
      if (isWordOpen || current !== '') {
        words.push(current);
        current = '';
        isWordOpen = false;
      }
      continue;
    }
    current += char;
  }
  if (quote !== null) {
    return null;
  }
  if (isWordOpen || current !== '') {
    words.push(current);
  }
  return words;
};

export const checkAcpCommand = ({ command, argsText }: Params): AcpCommandCheck => {
  const trimmed = command.trim();
  if (trimmed === '') {
    return { kind: 'invalid', reason: 'Enter the command that starts the agent.' };
  }
  if (/\s/.test(trimmed)) {
    return {
      kind: 'invalid',
      reason: 'Put only the program in Command. Its arguments go in Arguments.',
    };
  }
  const args = splitAcpArgs({ text: argsText });
  if (args === null) {
    return { kind: 'invalid', reason: 'A quote in the arguments is never closed.' };
  }
  return { kind: 'ok', command: trimmed, args };
};
