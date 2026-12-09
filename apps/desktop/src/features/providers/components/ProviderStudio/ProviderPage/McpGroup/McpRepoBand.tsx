import { Band, SkeletonRow } from '@goodboy/ui';
import { McpServerRow } from './McpServerRow';
import { useCursorMcpStatus } from './useCursorMcpStatus';

type Props = {
  readonly name: string;
  readonly repoPath: string;
};

const REASON_LINE: Record<string, string> = {
  not_installed: 'The Cursor CLI is not installed.',
  no_folder: 'The repository folder is missing.',
  timed_out: 'The server list did not answer in time.',
};

const FALLBACK_LINE = 'The server list could not be read.';

export const McpRepoBand = ({ name, repoPath }: Props) => {
  const { status, isLoading } = useCursorMcpStatus({ repoPath });
  const hasPlugin = status?.servers.some((server) => !server.canLogin) === true;
  return (
    <Band variant="card" label={`MCP servers in ${name}`} ariaLabel={`MCP servers in ${name}`}>
      {status === null && isLoading ? <SkeletonRow label="Reading servers" /> : null}
      {status?.reason != null ? (
        <p className="text-meta text-muted-foreground">
          {REASON_LINE[status.reason] ?? FALLBACK_LINE}
        </p>
      ) : null}
      {status?.reason === null && status.servers.length === 0 ? (
        <p className="text-meta text-muted-foreground">No servers are set up in Cursor.</p>
      ) : null}
      {status?.servers.map((server) => (
        <McpServerRow key={server.name} repoPath={repoPath} server={server} />
      ))}
      {hasPlugin ? (
        <p className="text-meta text-muted-foreground">
          Marketplace plugin servers cannot sign in with mcp login. Add them to your Cursor mcp.json
          first.
        </p>
      ) : null}
    </Band>
  );
};
