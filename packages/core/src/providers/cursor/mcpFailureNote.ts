import type { McpFailure } from './mcpFailure';

type Params = {
  readonly failure: McpFailure;
};

const PLUGIN_PREFIX = 'plugin-';

export const mcpFailureNote = ({ failure }: Params): string => {
  if (failure.kind === 'denied') {
    const place = failure.server === null ? '' : ` on ${failure.server}`;
    const tool = failure.tool === null ? 'An MCP tool' : `${failure.tool}${place}`;
    return `${tool} was not allowed for this role; Goodboy allows only read tools here.`;
  }
  if (failure.server.startsWith(PLUGIN_PREFIX)) {
    const plain = failure.server.split('-')[1] ?? 'server';
    return `${failure.server} is a marketplace plugin server and "cursor-agent mcp login" cannot reach it. Add the server to your Cursor mcp.json under a plain name (for example ${plain}), then run: cd <repo> && cursor-agent mcp login ${plain}`;
  }
  return `${failure.server} needs sign-in. Run: cd <repo> && cursor-agent mcp login ${failure.server}`;
};
