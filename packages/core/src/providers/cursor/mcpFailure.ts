export type McpFailure =
  | { readonly kind: 'needs_auth'; readonly server: string }
  | { readonly kind: 'denied'; readonly server: string | null; readonly tool: string | null };

type Params = {
  readonly text: string;
};

const NEEDS_AUTH = /([\w.-]+):?\s+(?:needs|requires)[ _]authentication/i;
const REJECTED_MCP = /Tool rejected:\s*User rejected MCP:\s*([\w.-]+)/;
const DENIED =
  /(?:rejected|denied|blocked) by (?:the )?approval|approval (?:was )?(?:rejected|denied)/i;
const ALLOW_RULE = /Mcp\(([\w.-]+):([\w.-]+)\)/;
const TOOL_NAME = /"toolName"\s*:\s*"([\w.-]+)"/;
const SERVER_NAME = /"(?:providerIdentifier|serverName|server)"\s*:\s*"([\w.-]+)"/;

type SplitParams = {
  readonly joined: string;
};

const splitServerTool = ({ joined }: SplitParams): McpFailure => {
  const cut = joined.lastIndexOf('-');
  if (cut <= 0 || cut === joined.length - 1) {
    return { kind: 'denied', server: null, tool: joined };
  }
  return { kind: 'denied', server: joined.slice(0, cut), tool: joined.slice(cut + 1) };
};

export const mcpFailureOf = ({ text }: Params): McpFailure | null => {
  const rejected = REJECTED_MCP.exec(text)?.[1];
  if (rejected !== undefined) {
    return splitServerTool({ joined: rejected });
  }
  if (DENIED.test(text)) {
    const rule = ALLOW_RULE.exec(text);
    return {
      kind: 'denied',
      server: rule?.[1] ?? SERVER_NAME.exec(text)?.[1] ?? null,
      tool: rule?.[2] ?? TOOL_NAME.exec(text)?.[1] ?? null,
    };
  }
  const server = NEEDS_AUTH.exec(text)?.[1];
  if (server === undefined) {
    return null;
  }
  return { kind: 'needs_auth', server };
};
