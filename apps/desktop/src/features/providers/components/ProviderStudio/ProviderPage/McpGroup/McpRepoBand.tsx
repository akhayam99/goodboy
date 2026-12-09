import { Band, EmptyLine, SkeletonRow } from '@goodboy/ui';
import { McpServerRow } from './McpServerRow';
import type { McpProviderId } from './McpProviderId';
import { useMcpStatus } from './useMcpStatus';

type Props = {
  readonly providerId: McpProviderId;
  readonly label: string;
  readonly repoPath: string;
};

const FALLBACK_LINE = "The server list couldn't be read.";

const CLI_NAME: Record<McpProviderId, string> = { cursor: 'Cursor', codex: 'Codex' };

const REASON_LINE: Record<string, string> = {
  no_folder: 'The repository folder is missing.',
  timed_out: "The server list didn't answer in time.",
};

type ReasonParams = {
  readonly providerId: McpProviderId;
  readonly reason: string;
};

const reasonLine = ({ providerId, reason }: ReasonParams): string =>
  reason === 'not_installed'
    ? `The ${CLI_NAME[providerId]} CLI isn't installed.`
    : (REASON_LINE[reason] ?? FALLBACK_LINE);

export const McpRepoBand = ({ providerId, label, repoPath }: Props) => {
  const { status, isLoading } = useMcpStatus({ providerId, repoPath });
  const hasPlugin = status?.servers.some((server) => !server.canLogin) === true;
  return (
    <Band variant="card" label={label} ariaLabel={label}>
      {status === null && isLoading ? <SkeletonRow label="Reading servers" /> : null}
      {status?.reason != null ? (
        <EmptyLine>{reasonLine({ providerId, reason: status.reason })}</EmptyLine>
      ) : null}
      {status?.reason === null && status.servers.length === 0 ? (
        <EmptyLine>{`No servers are set up in ${CLI_NAME[providerId]}.`}</EmptyLine>
      ) : null}
      {status?.servers.map((server) => (
        <McpServerRow
          key={server.name}
          providerId={providerId}
          repoPath={repoPath}
          server={server}
        />
      ))}
      {providerId === 'cursor' && hasPlugin ? (
        <p className="text-meta text-muted-foreground">
          Marketplace plugin servers can't sign in with mcp login. Add them to your Cursor mcp.json
          first.
        </p>
      ) : null}
    </Band>
  );
};
