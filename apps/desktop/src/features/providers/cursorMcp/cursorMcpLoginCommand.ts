type Params = {
  readonly repoPath: string;
  readonly server: string;
};

type QuoteParams = {
  readonly text: string;
};

const quoted = ({ text }: QuoteParams): string =>
  /^[\w@%+=:,./-]+$/.test(text) ? text : `'${text.replace(/'/g, `'\\''`)}'`;

export const cursorMcpLoginCommand = ({ repoPath, server }: Params): string =>
  `cd ${quoted({ text: repoPath })} && cursor-agent mcp login ${quoted({ text: server })}`;
