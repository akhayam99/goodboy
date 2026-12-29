type Params = {
  readonly command: string;
};

const QUERY_BIN_TOKENS: ReadonlySet<string> = new Set(['"$GOODBOY_BIN"', '$GOODBOY_BIN']);

export const ownToolTokenOf = ({ command }: Params): string | null => {
  const first = command.trim().split(/\s/, 1)[0] ?? '';
  return QUERY_BIN_TOKENS.has(first) ? first : null;
};
