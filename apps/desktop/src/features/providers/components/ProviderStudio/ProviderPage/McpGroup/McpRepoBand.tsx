import { Band, EmptyLine, SkeletonRow } from '@goodboy/ui';
import { McpServerRow } from './McpServerRow';
import { useCursorMcpStatus } from './useCursorMcpStatus';

type Props = {
  readonly name: string;
  readonly repoPath: string;
};

const REASON_LINE: Record<string, string> = {
  not_installed: "The Cursor CLI isn't installed.",
  no_folder: 'The repository folder is missing.',
  timed_out: "The server list didn't answer in time.",
};

const FALLBACK_LINE = "The server list couldn't be read.";

export const McpRepoBand = ({ name, repoPath }: Props) => {
  const { status, isLoading } = useCursorMcpStatus({ repoPath });
  const hasPlugin = status?.servers.some((server) => !server.canLogin) === true;
  return (
    <Band variant="card" label={`MCP servers in ${name}`} ariaLabel={`MCP servers in ${name}`}>
      {status === null && isLoading ? <SkeletonRow label="Reading servers" /> : null}
      {status?.reason != null ? (
        <EmptyLine>{REASON_LINE[status.reason] ?? FALLBACK_LINE}</EmptyLine>
      ) : null}
      {status?.reason === null && status.servers.length === 0 ? (
        <EmptyLine>No servers are set up in Cursor.</EmptyLine>
      ) : null}
      {status?.servers.map((server) => (
        <McpServerRow key={server.name} repoPath={repoPath} server={server} />
      ))}
      {hasPlugin ? (
        <p className="text-meta text-muted-foreground">
          Marketplace plugin servers can't sign in with mcp login. Add them to your Cursor mcp.json
          first.
        </p>
      ) : null}
    </Band>
  );
};
