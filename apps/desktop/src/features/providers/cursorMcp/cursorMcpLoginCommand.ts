type Params = {
  readonly repoPath: string;
  readonly server: string;
};

type QuoteParams = {
  readonly text: string;
};

const shellQuoted = ({ text }: QuoteParams): string =>
  /^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replace(/'/g, `'\\''`)}'`;

export const cursorMcpLoginCommand = ({ repoPath, server }: Params): string =>
  `cd ${shellQuoted({ text: repoPath })} && cursor-agent mcp login ${shellQuoted({ text: server })}`;
