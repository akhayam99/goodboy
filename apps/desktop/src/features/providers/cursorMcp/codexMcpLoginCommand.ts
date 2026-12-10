type Params = {
  readonly server: string;
};

export const codexMcpLoginCommand = ({ server }: Params): string => {
  const quoted = /^[\w@%+=:,./-]+$/.test(server) ? server : `'${server.replace(/'/g, `'\\''`)}'`;
  return `codex mcp login ${quoted}`;
};
