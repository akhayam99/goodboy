type Params = {
  readonly line: string;
};

const PREAMBLE = /^(set\s+-|cd\s+"?\$\(dirname\b)/;

export const isCommandLine = ({ line }: Params): boolean => {
  const text = line.trim();
  return text !== '' && !text.startsWith('#') && !PREAMBLE.test(text);
};
