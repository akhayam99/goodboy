export type McpFailure =
  | { readonly kind: 'needs_auth'; readonly server: string }
  | { readonly kind: 'denied'; readonly server: string | null; readonly tool: string | null };

type Params = {
  readonly text: string;
};

const NEEDS_AUTH = /([\w.-]+):?\s+(?:needs|requires)[ _]authentication/i;
const DENIED =
  /(?:rejected|denied|blocked) by (?:the )?approval|approval (?:was )?(?:rejected|denied)/i;
const ALLOW_RULE = /Mcp\(([\w.-]+):([\w.-]+)\)/;
const TOOL_NAME = /"toolName"\s*:\s*"([\w.-]+)"/;
const SERVER_NAME = /"(?:providerIdentifier|serverName|server)"\s*:\s*"([\w.-]+)"/;

export const mcpFailureOf = ({ text }: Params): McpFailure | null => {
  if (DENIED.test(text)) {
    const rule = ALLOW_RULE.exec(text);
    return {
      kind: 'denied',
      server: rule?.[1] ?? SERVER_NAME.exec(text)?.[1] ?? null,
      tool: rule?.[2] ?? TOOL_NAME.exec(text)?.[1] ?? null,
    };
  }
  const auth = NEEDS_AUTH.exec(text);
  const server = auth?.[1];
  if (server === undefined) {
    return null;
  }
  return { kind: 'needs_auth', server };
};
